"use client";

import type { ReactNode } from "react";
import { Button, Modal, Spin, Tag, Tooltip } from "antd";
import { AudioMutedOutlined, AudioOutlined, PhoneOutlined, SoundOutlined, StopOutlined } from "@ant-design/icons";
import type { AudioCall, CallRefusal, CallState, MicProblem } from "@/hooks/useAudioCall";
import { formatCallDuration } from "@/lib/call-events";

interface CallModalProps {
  call: AudioCall;
  /** The viewer is the vehicle's owner (the other person is the anonymous scanner). */
  isOwner: boolean;
  isPeerOnline: boolean;
  /** Closes the call screen and puts the cursor in the message box. */
  onLeaveMessage: () => void;
  /** Owner only: block the person who is calling. */
  onBlock?: () => void;
}

const TITLES: Record<Exclude<CallState, "IDLE">, string> = {
  CALLING: "Calling...",
  RINGING: "Incoming call",
  CONNECTING: "Connecting...",
  CONNECTED: "Call in progress",
  ENDED: "Call ended",
  TIMEOUT: "No answer",
  REJECTED: "Call declined",
  REFUSED: "Call not placed",
  MIC_PROBLEM: "Microphone needed",
  FAILED: "Connection lost",
};

const REFUSALS: Record<CallRefusal, string> = {
  chat_ended: "This chat has ended, so calls are no longer possible.",
  calls_disabled: "The owner does not take calls for this vehicle.",
  quiet_hours: "The owner is not taking calls right now.",
  limit: "You have already tried calling several times.",
  busy: "A call is already in progress in this chat.",
  unreachable: "We could not reach the server. Check your connection and try again.",
};

const MIC_PROBLEMS: Record<MicProblem, string> = {
  blocked: "Microphone access is blocked. Allow the microphone for this site in your browser's settings, then call again.",
  missing: "No microphone was found on this device.",
  unsupported: "This browser cannot make calls. Open PakLink in an up-to-date browser over a secure (https) connection.",
};

/** States where a message is the sensible next step. */
const MESSAGE_FALLBACK: ReadonlySet<CallState> = new Set<CallState>(["TIMEOUT", "REJECTED", "REFUSED"]);
const IN_CALL: ReadonlySet<CallState> = new Set<CallState>(["CONNECTING", "CONNECTED"]);

/** Hang-up icon: the phone handset turned face down. */
const hangUpIcon = <PhoneOutlined className="rotate-[135deg]" />;
const ROUND_BUTTON = "!h-14 !w-14";

function subtitle(call: AudioCall, isOwner: boolean, isPeerOnline: boolean): string {
  const them = isOwner ? "They" : "The owner";
  switch (call.state) {
    case "CALLING":
      if (isPeerOnline) return `${them} ${isOwner ? "are" : "is"} in the chat. Ringing...`;
      return isOwner ? "Waiting for them to come back to the chat." : "Notifying the owner by notification and SMS.";
    case "RINGING":
      return isOwner ? "Someone at your vehicle is calling you." : "The owner is calling you.";
    case "CONNECTING":
      return "Setting up a secure anonymous connection.";
    case "CONNECTED":
      return "Secure anonymous connection";
    case "ENDED":
      return call.durationSeconds > 0 ? `Lasted ${formatCallDuration(call.durationSeconds)}` : "PakLink anonymous voice call";
    case "TIMEOUT":
      return `${them} did not pick up. You can leave a message instead.`;
    case "REJECTED":
      return `${them} declined the call. You can leave a message instead.`;
    case "REFUSED":
      return call.refusal ? REFUSALS[call.refusal] : "The call could not be placed.";
    case "MIC_PROBLEM":
      return call.micProblem ? MIC_PROBLEMS[call.micProblem] : "The microphone could not be used.";
    case "FAILED":
      return "The call dropped because the connection between you was lost.";
    default:
      return "";
  }
}

function RoundAction({ title, children }: { title: string; children: ReactNode }) {
  return <Tooltip title={title}>{children}</Tooltip>;
}

/** The call screen: ringing, in-call controls, and what to do when a call did not happen. Purely presentational. */
export default function CallModal({ call, isOwner, isPeerOnline, onLeaveMessage, onBlock }: CallModalProps) {
  const { state } = call;
  // The audio element stays mounted so the call hook can attach the other person's voice to it.
  const audio = <audio ref={call.remoteAudioRef} autoPlay playsInline />;
  if (state === "IDLE") return audio;

  const ringing = state === "CALLING" || state === "RINGING";
  const dismissible = !ringing && !IN_CALL.has(state) && state !== "ENDED";

  return (
    <>
      {audio}
      <Modal
        open
        centered
        closable={false}
        mask={{ closable: false }}
        keyboard={false}
        footer={null}
        width={360}
        // The chat decides where focus goes after the call screen closes (e.g. the message box).
        focusable={{ focusTriggerAfterClose: false }}
      >
        <div className="flex flex-col items-center py-4 text-center" role="status" aria-live="polite">
          <span className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary-soft text-3xl text-primary-text" aria-hidden="true">
            <PhoneOutlined />
          </span>
          <h2 className="text-xl font-semibold text-text">{TITLES[state]}</h2>
          <p className="mt-1 text-text-dim">{subtitle(call, isOwner, isPeerOnline)}</p>

          <div className="mt-3 flex min-h-8 items-center gap-2">
            {ringing && call.ringSecondsLeft !== null && <span className="font-mono text-sm text-text-dim">{call.ringSecondsLeft}s</span>}
            {state === "CONNECTED" && <span className="font-mono text-lg font-semibold text-text">{formatCallDuration(call.durationSeconds)}</span>}
            {state === "CONNECTED" && call.quality === "poor" && <Tag color="warning" className="!m-0">Poor connection</Tag>}
            {state === "CONNECTED" && call.quality === "reconnecting" && <Tag color="error" className="!m-0">Reconnecting...</Tag>}
            {state === "CONNECTING" && <Spin size="small" />}
          </div>

          <div className="mt-4 flex items-center gap-6">
            {state === "RINGING" && (
              <>
                <RoundAction title="Decline">
                  <Button danger type="primary" shape="circle" size="large" icon={hangUpIcon} onClick={call.decline} aria-label="Decline call" className={ROUND_BUTTON} />
                </RoundAction>
                <RoundAction title="Answer">
                  <Button type="primary" shape="circle" size="large" icon={<PhoneOutlined />} onClick={call.answer} aria-label="Answer call" className={ROUND_BUTTON} />
                </RoundAction>
              </>
            )}

            {state === "CALLING" && (
              <RoundAction title="Cancel call">
                <Button danger type="primary" shape="circle" size="large" icon={hangUpIcon} onClick={call.hangUp} aria-label="Cancel call" className={ROUND_BUTTON} />
              </RoundAction>
            )}

            {IN_CALL.has(state) && (
              <>
                <RoundAction title={call.isMuted ? "Unmute" : "Mute"}>
                  <Button
                    shape="circle"
                    size="large"
                    icon={call.isMuted ? <AudioMutedOutlined /> : <AudioOutlined />}
                    onClick={call.toggleMute}
                    aria-label={call.isMuted ? "Unmute microphone" : "Mute microphone"}
                    aria-pressed={call.isMuted}
                    className={ROUND_BUTTON}
                  />
                </RoundAction>
                {call.canSwitchOutput && (
                  <RoundAction title={`Sound: ${call.outputLabel}. Tap to switch.`}>
                    <Button shape="circle" size="large" icon={<SoundOutlined />} onClick={call.switchOutput} aria-label="Switch speaker" className={ROUND_BUTTON} />
                  </RoundAction>
                )}
                <RoundAction title="Hang up">
                  <Button danger type="primary" shape="circle" size="large" icon={hangUpIcon} onClick={call.hangUp} aria-label="Hang up" className={ROUND_BUTTON} />
                </RoundAction>
              </>
            )}
          </div>

          {dismissible && (
            <div className="mt-2 flex w-full flex-col gap-2">
              {MESSAGE_FALLBACK.has(state) && call.refusal !== "chat_ended" && (
                <Button type="primary" size="large" block onClick={onLeaveMessage}>
                  Leave a message instead
                </Button>
              )}
              <Button size="large" block onClick={call.dismiss}>
                Close
              </Button>
            </div>
          )}

          {state === "RINGING" && onBlock && (
            <Button type="link" danger icon={<StopOutlined />} onClick={onBlock} className="!mt-5">
              Block this person
            </Button>
          )}
        </div>
      </Modal>
    </>
  );
}
