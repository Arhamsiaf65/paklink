"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { startRingtone } from "@/lib/ringtone";

/**
 * - `CALLING` / `RINGING`: an outgoing / incoming call is ringing
 * - `CONNECTING` / `CONNECTED`: picked up; audio is being set up / flowing
 * - `ENDED`: hung up (closes by itself)
 * - `TIMEOUT`, `REJECTED`, `REFUSED`, `MIC_PROBLEM`, `FAILED`: the call did not happen or broke;
 *   these stay on screen until dismissed so the user can read why and choose what to do next
 */
export type CallState = "IDLE" | "CALLING" | "RINGING" | "CONNECTING" | "CONNECTED" | "ENDED" | "TIMEOUT" | "REJECTED" | "REFUSED" | "MIC_PROBLEM" | "FAILED";

/** Why the server would not place the call (mirrors CallRefusal in be/src/modules/calls/call.service.ts). */
export type CallRefusal = "chat_ended" | "calls_disabled" | "quiet_hours" | "limit" | "busy" | "unreachable";

export type MicProblem = "blocked" | "missing" | "unsupported";

export type CallQuality = "good" | "poor" | "reconnecting";

export interface AudioCall {
  state: CallState;
  /** Set while `state` is REFUSED. */
  refusal: CallRefusal | null;
  /** Set while `state` is MIC_PROBLEM. */
  micProblem: MicProblem | null;
  /** Seconds the call will keep ringing; null when nothing is ringing. */
  ringSecondsLeft: number | null;
  /** Length of the connected call so far (kept after it ends, for the summary). */
  durationSeconds: number;
  quality: CallQuality;
  isMuted: boolean;
  /** Name of the speaker or headset in use, when the browser lets the page choose one. */
  outputLabel: string | null;
  canSwitchOutput: boolean;
  start: () => Promise<void>;
  answer: () => Promise<void>;
  decline: () => void;
  /** Cancels a ringing outgoing call or ends a call in progress. */
  hangUp: () => void;
  /** Closes the result screen of a call that did not happen. */
  dismiss: () => void;
  toggleMute: () => void;
  switchOutput: () => Promise<void>;
  remoteAudioRef: React.RefObject<HTMLAudioElement>;
}

interface CallSignal {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

type InitiateResult = { status: "ringing"; ringSeconds: number; peerOnline: boolean } | { status: "refused"; reason: CallRefusal };

const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];
const ENDED_SCREEN_MS = 2000;
const INITIATE_TIMEOUT_MS = 8000;
/** How long a dropped connection may take to come back before the call is given up. */
const RECONNECT_LIMIT_MS = 20_000;
const QUALITY_CHECK_MS = 2000;
const POOR_PACKET_LOSS = 0.08;
const POOR_ROUND_TRIP_SECONDS = 0.5;

/** Sink selection is not in every browser's (or TypeScript's) HTMLAudioElement yet. */
type OutputSelectableAudio = HTMLAudioElement & { setSinkId?: (deviceId: string) => Promise<void> };

function describeMicError(error: unknown): MicProblem {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  return "blocked";
}

/** Anonymous in-browser voice call over the chat's socket. `socket` is null until the chat is connected. */
export function useAudioCall(socket: Socket | null): AudioCall {
  const [state, setState] = useState<CallState>("IDLE");
  const [refusal, setRefusal] = useState<CallRefusal | null>(null);
  const [micProblem, setMicProblem] = useState<MicProblem | null>(null);
  const [ringEndsAt, setRingEndsAt] = useState<number | null>(null);
  const [connectedAt, setConnectedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [quality, setQuality] = useState<CallQuality>("good");
  const [isMuted, setIsMuted] = useState(false);
  const [outputs, setOutputs] = useState<MediaDeviceInfo[]>([]);
  const [outputIndex, setOutputIndex] = useState(0);

  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const localStream = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  /** ICE candidates that arrived before the remote description; they cannot be added until it is set. */
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  /** The caller makes every offer, including the ones that repair a dropped connection. */
  const isCaller = useRef(false);
  const reconnectTimer = useRef<number | null>(null);
  const endedTimer = useRef<number | null>(null);
  // Socket handlers are registered once per socket, so they read the current state from a ref.
  const stateRef = useRef<CallState>("IDLE");
  const connectedAtRef = useRef<number | null>(null);

  const moveTo = useCallback((next: CallState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimer.current !== null) window.clearTimeout(reconnectTimer.current);
    reconnectTimer.current = null;
  }, []);

  /** Releases the microphone and the peer connection. */
  const releaseMedia = useCallback(() => {
    clearReconnectTimer();
    localStream.current?.getTracks().forEach((track) => track.stop());
    localStream.current = null;
    peerConnection.current?.close();
    peerConnection.current = null;
    pendingCandidates.current = [];
    setIsMuted(false);
    setQuality("good");
  }, [clearReconnectTimer]);

  /** Ends the local side of the call and shows `next` (a result screen, or IDLE for none). */
  const finish = useCallback(
    (next: CallState) => {
      if (connectedAtRef.current !== null) setDurationSeconds(Math.round((Date.now() - connectedAtRef.current) / 1000));
      connectedAtRef.current = null;
      setConnectedAt(null);
      setRingEndsAt(null);
      releaseMedia();
      moveTo(next);

      if (endedTimer.current !== null) window.clearTimeout(endedTimer.current);
      endedTimer.current = null;
      if (next !== "ENDED") return;
      endedTimer.current = window.setTimeout(() => {
        if (stateRef.current === "ENDED") moveTo("IDLE");
      }, ENDED_SCREEN_MS);
    },
    [moveTo, releaseMedia],
  );

  /** Asks for the microphone; on failure shows why and returns null. */
  const openMicrophone = useCallback(async (): Promise<MediaStream | null> => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicProblem("unsupported");
      moveTo("MIC_PROBLEM");
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      // Device names are only readable once microphone access was granted.
      const devices = await navigator.mediaDevices.enumerateDevices();
      setOutputs(devices.filter((device) => device.kind === "audiooutput"));
      setOutputIndex(0);
      return stream;
    } catch (error) {
      console.error("Could not open the microphone", error);
      setMicProblem(describeMicError(error));
      moveTo("MIC_PROBLEM");
      return null;
    }
  }, [moveTo]);

  /** Caller only: renegotiates the audio path after a network change. */
  const repairConnection = useCallback(async () => {
    const connection = peerConnection.current;
    if (!connection || !isCaller.current || !socket) return;
    try {
      const offer = await connection.createOffer({ iceRestart: true });
      await connection.setLocalDescription(offer);
      socket.emit("call:signal", { description: offer });
    } catch (error) {
      console.error("Could not renegotiate the call", error);
    }
  }, [socket]);

  const createPeerConnection = useCallback(() => {
    const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    connection.onicecandidate = (event) => {
      if (event.candidate) socket?.emit("call:signal", { candidate: event.candidate });
    };

    connection.ontrack = (event) => {
      const audio = remoteAudioRef.current;
      if (!audio) return;
      audio.srcObject = event.streams[0] ?? null;
      audio.play().catch((error) => console.error("Could not play the caller's audio", error));
    };

    connection.oniceconnectionstatechange = () => {
      const iceState = connection.iceConnectionState;

      if (iceState === "connected" || iceState === "completed") {
        clearReconnectTimer();
        setQuality("good");
        if (connectedAtRef.current === null) {
          connectedAtRef.current = Date.now();
          setConnectedAt(connectedAtRef.current);
        }
        moveTo("CONNECTED");
        return;
      }

      if (iceState !== "disconnected" && iceState !== "failed") return;
      // Before the first connection there is nothing to recover: a failure here means the two networks cannot reach each other.
      if (connectedAtRef.current === null) {
        if (iceState !== "failed") return;
        socket?.emit("call:end", { reason: "connection_failed" });
        finish("FAILED");
        return;
      }

      setQuality("reconnecting");
      if (iceState === "failed") void repairConnection();
      if (reconnectTimer.current !== null) return;
      reconnectTimer.current = window.setTimeout(() => {
        reconnectTimer.current = null;
        socket?.emit("call:end", { reason: "connection_lost" });
        finish("FAILED");
      }, RECONNECT_LIMIT_MS);
    };

    localStream.current?.getTracks().forEach((track) => connection.addTrack(track, localStream.current as MediaStream));
    peerConnection.current = connection;
    return connection;
  }, [socket, clearReconnectTimer, moveTo, finish, repairConnection]);

  const start = useCallback(async () => {
    if (!socket || stateRef.current === "CALLING" || stateRef.current === "RINGING" || stateRef.current === "CONNECTING" || stateRef.current === "CONNECTED") return;

    // Microphone first: nobody is rung by a caller who then turns out unable to speak.
    const stream = await openMicrophone();
    if (!stream) return;
    localStream.current = stream;
    isCaller.current = true;
    setRefusal(null);
    setDurationSeconds(0);

    let result: InitiateResult;
    try {
      result = await socket.timeout(INITIATE_TIMEOUT_MS).emitWithAck("call:initiate", {});
    } catch (error) {
      console.error("The server did not confirm the call", error);
      result = { status: "refused", reason: "unreachable" };
    }

    if (result.status === "refused") {
      setRefusal(result.reason);
      finish("REFUSED");
      return;
    }
    setRingEndsAt(Date.now() + result.ringSeconds * 1000);
    moveTo("CALLING");
  }, [socket, openMicrophone, finish, moveTo]);

  const answer = useCallback(async () => {
    if (!socket || stateRef.current !== "RINGING") return;

    const stream = await openMicrophone();
    if (!stream) {
      socket.emit("call:reject", { reason: "mic_error" });
      setRingEndsAt(null);
      return;
    }
    localStream.current = stream;
    isCaller.current = false;
    setDurationSeconds(0);
    setRingEndsAt(null);
    moveTo("CONNECTING");
    createPeerConnection();
    socket.emit("call:accept", {});
  }, [socket, openMicrophone, moveTo, createPeerConnection]);

  const decline = useCallback(() => {
    if (stateRef.current !== "RINGING") return;
    socket?.emit("call:reject", { reason: "user" });
    finish("IDLE");
  }, [socket, finish]);

  const hangUp = useCallback(() => {
    const current = stateRef.current;
    if (current === "CALLING") {
      socket?.emit("call:cancel", {});
      finish("IDLE");
      return;
    }
    if (current === "CONNECTING" || current === "CONNECTED") {
      socket?.emit("call:end", { reason: "user" });
      finish("ENDED");
    }
  }, [socket, finish]);

  const dismiss = useCallback(() => {
    const current = stateRef.current;
    if (current === "CALLING" || current === "RINGING" || current === "CONNECTING" || current === "CONNECTED") return;
    setRefusal(null);
    setMicProblem(null);
    moveTo("IDLE");
  }, [moveTo]);

  const toggleMute = useCallback(() => {
    const tracks = localStream.current?.getAudioTracks() ?? [];
    const [firstTrack] = tracks;
    if (!firstTrack) return;
    const muted = firstTrack.enabled;
    tracks.forEach((track) => {
      track.enabled = !muted;
    });
    setIsMuted(muted);
  }, []);

  const switchOutput = useCallback(async () => {
    const audio = remoteAudioRef.current as OutputSelectableAudio | null;
    if (!audio?.setSinkId || outputs.length < 2) return;
    const nextIndex = (outputIndex + 1) % outputs.length;
    const nextOutput = outputs[nextIndex];
    if (!nextOutput) return;
    try {
      await audio.setSinkId(nextOutput.deviceId);
      setOutputIndex(nextIndex);
    } catch (error) {
      console.error("Could not switch the audio output", error);
    }
  }, [outputs, outputIndex]);

  // Signalling from the other side and from the server.
  useEffect(() => {
    if (!socket) return;

    const onIncoming = ({ secondsLeft }: { secondsLeft: number }) => {
      const current = stateRef.current;
      if (current === "CALLING" || current === "RINGING" || current === "CONNECTING" || current === "CONNECTED") return;
      setRingEndsAt(Date.now() + secondsLeft * 1000);
      moveTo("RINGING");
    };

    const onAccepted = async () => {
      if (stateRef.current !== "CALLING") return;
      setRingEndsAt(null);
      moveTo("CONNECTING");
      try {
        const connection = createPeerConnection();
        const offer = await connection.createOffer();
        await connection.setLocalDescription(offer);
        socket.emit("call:signal", { description: offer });
      } catch (error) {
        console.error("Could not set up the call", error);
        socket.emit("call:end", { reason: "setup_failed" });
        finish("FAILED");
      }
    };

    const onSignal = async (signal: CallSignal) => {
      const connection = peerConnection.current;
      if (!connection) return;
      try {
        if (signal.candidate) {
          if (connection.remoteDescription) await connection.addIceCandidate(signal.candidate);
          else pendingCandidates.current.push(signal.candidate);
          return;
        }
        if (!signal.description) return;

        await connection.setRemoteDescription(signal.description);
        for (const candidate of pendingCandidates.current.splice(0)) await connection.addIceCandidate(candidate);
        if (signal.description.type !== "offer") return;

        const reply = await connection.createAnswer();
        await connection.setLocalDescription(reply);
        socket.emit("call:signal", { description: reply });
      } catch (error) {
        console.error("Could not process call signalling", error);
      }
    };

    // The person being called declined: the caller is told, and their other tabs stop ringing.
    const onRejected = () => {
      if (stateRef.current === "CALLING") finish("REJECTED");
      else if (stateRef.current === "RINGING") finish("IDLE");
    };

    const onCancelled = () => {
      if (stateRef.current === "RINGING") finish("IDLE");
    };

    const onMissed = () => {
      if (stateRef.current === "CALLING") finish("TIMEOUT");
      else if (stateRef.current === "RINGING") finish("IDLE");
    };

    const onEnded = () => {
      const current = stateRef.current;
      if (current === "CONNECTING" || current === "CONNECTED") finish("ENDED");
      else if (current === "CALLING" || current === "RINGING") finish("IDLE");
    };

    const onPeerReconnecting = () => {
      if (stateRef.current === "CONNECTED") setQuality("reconnecting");
    };

    // The socket of one side came back mid-call. A page that was reloaded has lost the call and ends it for both.
    const onResumed = () => {
      if (!peerConnection.current) {
        socket.emit("call:end", { reason: "lost" });
        return;
      }
      void repairConnection();
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:signal", onSignal);
    socket.on("call:rejected", onRejected);
    socket.on("call:cancelled", onCancelled);
    socket.on("call:missed", onMissed);
    socket.on("call:ended", onEnded);
    socket.on("call:peer-reconnecting", onPeerReconnecting);
    socket.on("call:peer-reconnected", onResumed);
    socket.on("call:resume", onResumed);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:signal", onSignal);
      socket.off("call:rejected", onRejected);
      socket.off("call:cancelled", onCancelled);
      socket.off("call:missed", onMissed);
      socket.off("call:ended", onEnded);
      socket.off("call:peer-reconnecting", onPeerReconnecting);
      socket.off("call:peer-reconnected", onResumed);
      socket.off("call:resume", onResumed);
    };
  }, [socket, moveTo, finish, createPeerConnection, repairConnection]);

  // One clock drives the ring countdown and the call timer.
  const isTicking = state === "CALLING" || state === "RINGING" || state === "CONNECTED";
  useEffect(() => {
    if (!isTicking) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isTicking]);

  // Ring while a call is waiting to be picked up.
  useEffect(() => {
    if (state !== "CALLING" && state !== "RINGING") return;
    return startRingtone(state === "RINGING" ? "incoming" : "outgoing");
  }, [state]);

  // Watch packet loss and delay while connected.
  useEffect(() => {
    if (state !== "CONNECTED") return;
    let previous = { lost: 0, received: 0 };

    const timer = window.setInterval(async () => {
      const connection = peerConnection.current;
      if (!connection || connection.iceConnectionState === "disconnected" || connection.iceConnectionState === "failed") return;

      let lost = 0;
      let received = 0;
      let roundTripSeconds = 0;
      (await connection.getStats()).forEach((report) => {
        if (report.type === "inbound-rtp" && report.kind === "audio") {
          lost = report.packetsLost ?? 0;
          received = report.packetsReceived ?? 0;
        }
        if (report.type === "candidate-pair" && report.nominated) roundTripSeconds = report.currentRoundTripTime ?? 0;
      });

      const lostNow = lost - previous.lost;
      const total = lostNow + (received - previous.received);
      previous = { lost, received };
      const lossRate = total > 0 ? lostNow / total : 0;
      setQuality(lossRate > POOR_PACKET_LOSS || roundTripSeconds > POOR_ROUND_TRIP_SECONDS ? "poor" : "good");
    }, QUALITY_CHECK_MS);

    return () => window.clearInterval(timer);
  }, [state]);

  // Leaving the page releases the microphone.
  useEffect(
    () => () => {
      if (endedTimer.current !== null) window.clearTimeout(endedTimer.current);
      if (reconnectTimer.current !== null) window.clearTimeout(reconnectTimer.current);
      localStream.current?.getTracks().forEach((track) => track.stop());
      peerConnection.current?.close();
    },
    [],
  );

  const canSwitchOutput = outputs.length > 1 && typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;

  return {
    state,
    refusal,
    micProblem,
    ringSecondsLeft: ringEndsAt === null ? null : Math.max(0, Math.ceil((ringEndsAt - now) / 1000)),
    durationSeconds: connectedAt === null ? durationSeconds : Math.max(0, Math.floor((now - connectedAt) / 1000)),
    quality,
    isMuted,
    outputLabel: canSwitchOutput ? outputs[outputIndex]?.label || "Speaker" : null,
    canSwitchOutput,
    start,
    answer,
    decline,
    hangUp,
    dismiss,
    toggleMute,
    switchOutput,
    remoteAudioRef,
  };
}
