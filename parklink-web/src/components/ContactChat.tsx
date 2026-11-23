"use client";

import { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { api } from "@/lib/api";
import { Button, Card, Modal, Result, Spin } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { useRouter } from "next/navigation";
import CallModal from "./CallModal";
import { useAudioCall } from "@/hooks/useAudioCall";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { blockScanner } from "@/services/contact-session.service";
import { useReplyAssist } from "@/hooks/use-reply-assist";
import { CallReadyCard } from "@/components/chat/call-ready-card";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ChatHeader } from "@/components/chat/chat-header";
import { MessageList } from "@/components/chat/message-list";
import type { ChatMessage } from "@/components/chat/chat-types";

type Message = ChatMessage;

interface StoredMessage {
    id: string;
    content: string;
    messageType?: Message["messageType"];
    mediaUrl?: string;
    latitude?: number;
    longitude?: number;
    createdAt: string;
    senderRole: Message["senderRole"];
    clientMessageId: string | null;
    status?: Message["status"];
}

interface ContactSession {
    role: Message["senderRole"];
    status: string;
    messages: StoredMessage[];
    vehicle?: { registrationNumber: string } | null;
    /** False when the vehicle's owner has turned calls off (only ever false for the scanner). */
    callsAllowed: boolean;
}

interface ChatProps {
    token: string;
    rolePath: "s" | "o";
}

export default function ContactChat({ token, rolePath }: ChatProps) {
    const [sessionData, setSessionData] = useState<ContactSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Once the chat is open, a problem with the session (expired, lost connection) is told once as a toast;
    // the input then stays disabled and says the chat has ended. Before that, the page shows a full error state.
    // An owner who just blocked the other person already got a confirmation; no second toast for the closed chat.
    const closedByMe = useRef(false);
    useEffect(() => {
        if (error && sessionData && !closedByMe.current) notify.warning(error);
    }, [error, sessionData]);
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputValue, setInputValue] = useState("");
    const [socket, setSocket] = useState<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isPeerOnline, setIsPeerOnline] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [showLocationConfirm, setShowLocationConfirm] = useState(false);
    const [showBlockConfirm, setShowBlockConfirm] = useState(false);
    // Arriving from "Anonymous Call" on the scan page (?call=1): offer a one-tap "Start call" (a tap also unlocks audio playback).
    const [callRequested, setCallRequested] = useState(false);
    const [isBlocking, setIsBlocking] = useState(false);
    // Owner only: quick replies and translation, asked for on demand.
    const assist = useReplyAssist(token);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [translation, setTranslation] = useState<string | null>(null);
    const messageInputRef = useRef<TextAreaRef>(null);

    
    const fileInputRef = useRef<HTMLInputElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    // The unmount cleanup needs the live socket; the `socket` state it closes over is still null at that point.
    const socketRef = useRef<Socket | null>(null);
    const router = useRouter();

    const call = useAudioCall(socket);

    useEffect(() => {
        setCallRequested(new URLSearchParams(window.location.search).get("call") === "1");
    }, []);

    useEffect(() => {
        const fetchSession = async () => {
            try {
                // If it's the owner, they might need to send credentials. api instance handles withCredentials.
                const res = await api.get(`/contact-session/session/${token}`);
                setSessionData(res.data);
                
                // Map existing messages correctly
                const existing: Message[] = (res.data as ContactSession).messages.map((m) => ({
                    id: m.id,
                    content: m.content,
                    messageType: m.messageType || "TEXT",
                    mediaUrl: m.mediaUrl,
                    latitude: m.latitude,
                    longitude: m.longitude,
                    createdAt: m.createdAt,
                    senderRole: m.senderRole,
                    clientMessageId: m.clientMessageId,
                    status: m.status || "SENT"
                }));
                setMessages(existing);
                
                if (res.data.status !== "ACTIVE") {
                    setError(res.data.status === "EXPIRED" ? "This communication session has expired." : "This chat has ended.");
                    setLoading(false);
                    return;
                }
                
                // Init socket with the resolved role
                initSocket(res.data.role);

            } catch (err) {
                setError(getApiErrorMessage(err, "Failed to load session"));
                setLoading(false);
            }
        };

        fetchSession();

        return () => {
            socketRef.current?.disconnect();
            socketRef.current = null;
        };
    }, [token]);

    // Handle window focus to mark messages as read
    useEffect(() => {
        const handleFocus = () => {
            if (socket) {
                setMessages(prev => {
                    const updated = [...prev];
                    let changed = false;
                    updated.forEach(m => {
                        if (m.senderRole !== sessionData?.role && m.status !== "READ") {
                            socket.emit("contact:status-update", { messageId: m.id, status: "READ" });
                            m.status = "READ";
                            changed = true;
                        }
                    });
                    return changed ? updated : prev;
                });
            }
        };

        window.addEventListener("focus", handleFocus);
        return () => window.removeEventListener("focus", handleFocus);
    }, [socket, sessionData]);

    const initSocket = (myRole: string) => {
        const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") || "http://localhost:4000";
        const newSocket = io(socketUrl, {
            auth: { token },
            withCredentials: true
        });

        newSocket.on("connect", () => {
            setIsConnected(true);
            setLoading(false);
            
            // On connect, emit READ for any unread incoming messages if window is focused
            if (document.hasFocus()) {
                setMessages(prev => {
                    prev.forEach(m => {
                        if (m.senderRole !== myRole && m.status !== "READ") {
                            newSocket.emit("contact:status-update", { messageId: m.id, status: "READ" });
                        }
                    });
                    return prev;
                });
            }
        });

        newSocket.on("disconnect", () => {
            setIsConnected(false);
            setIsPeerOnline(false);
        });

        newSocket.on("connect_error", (err) => {
            setError("Connection failed. " + err.message);
            setLoading(false);
        });

        newSocket.on("contact:presence-init", (data: { users: string[] }) => {
            const peerRole = myRole === "SCANNER" ? "OWNER" : "SCANNER";
            if (data.users.includes(peerRole)) setIsPeerOnline(true);
        });

        newSocket.on("contact:presence", (data: { role: string, status: string }) => {
            if (data.role !== myRole) {
                setIsPeerOnline(data.status === "online");
            }
        });

        newSocket.on("contact:message-status", (data: { messageId: string, status: Message["status"] }) => {
            setMessages(prev => prev.map(m => m.id === data.messageId ? { ...m, status: data.status } : m));
        });

        newSocket.on("contact:message", (msg: Message) => {
            setMessages(prev => {
                if (msg.clientMessageId && prev.some(m => m.clientMessageId === msg.clientMessageId)) {
                    // Update temp message with real id and status
                    return prev.map(m => m.clientMessageId === msg.clientMessageId ? { ...m, id: msg.id, status: msg.status || "SENT" } : m);
                }
                if (prev.some(m => m.id === msg.id)) return prev;
                return [...prev, msg];
            });

            // If it's from the other person, emit READ only if window is focused
            if (msg.senderRole !== myRole) {
                if (document.hasFocus()) {
                    newSocket.emit("contact:status-update", { messageId: msg.id, status: "READ" });
                }
            }
        });

        newSocket.on("contact:session-expired", () => {
            setError("This communication session has expired.");
            newSocket.disconnect();
        });

        socketRef.current = newSocket;
        setSocket(newSocket);
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const sendText = (content: string) => {
        if (!content.trim() || !socket || !isConnected) return;

        const clientMessageId = Math.random().toString(36).substring(7);
        const tempMsg: Message = {
            id: `temp-${clientMessageId}`,
            content,
            createdAt: new Date().toISOString(),
            senderRole: sessionData?.role || "SCANNER",
            clientMessageId,
            status: "PENDING"
        };

        // Optimistic update
        setMessages(prev => [...prev, tempMsg]);
        setInputValue("");

        socket.emit("contact:message", { content: tempMsg.content, messageType: "TEXT", clientMessageId }, (res?: { status: string; messageId?: string }) => {
            const messageId = res?.messageId;
            if (res?.status === "ok" && messageId) {
                setMessages(prev => prev.map(m => m.clientMessageId === clientMessageId ? { ...m, id: messageId, status: isPeerOnline ? "DELIVERED" : "SENT" } : m));
            }
        });
    };

    const sendMessage = (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        sendText(inputValue);
    };

    const showSuggestions = async () => {
        setTranslation(null);
        const result = await assist.suggest.mutateAsync().catch(() => null);
        if (result) setSuggestions(result.replies);
    };

    const sendSuggestion = (reply: string) => {
        sendText(reply);
        setSuggestions([]);
    };

    const showTranslation = async () => {
        setSuggestions([]);
        const result = await assist.translate.mutateAsync().catch(() => null);
        if (!result) return;
        if (result.translation) setTranslation(result.translation);
        else notify.info("Translation needs the AI, which is offline right now.");
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !isConnected) return;
        
        // Validation check
        if (file.size > 5 * 1024 * 1024) {
            notify.error("Image must be less than 5MB");
            return;
        }

        setIsUploading(true);
        const formData = new FormData();
        formData.append("image", file);

        try {
            await api.post(`/contact-session/session/${token}/image`, formData, {
                headers: { "Content-Type": "multipart/form-data" }
            });
            // The socket will emit the message back to us, so we don't need optimistic update for images right now
        } catch (err) {
            notify.error(getApiErrorMessage(err, "Failed to upload image"));
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const handleLocationShare = () => {
        if (!navigator.geolocation) {
            notify.error("Geolocation is not supported by your browser");
            return;
        }
        setShowLocationConfirm(true);
    };

    const confirmLocationSend = () => {
        setShowLocationConfirm(false);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                const clientMessageId = Math.random().toString(36).substring(7);
                
                socket?.emit("contact:message", { 
                    content: "", 
                    messageType: "LOCATION", 
                    latitude, 
                    longitude, 
                    clientMessageId 
                });
            },
            (error) => {
                console.error(error);
                notify.error("Failed to get location. Please ensure location permissions are granted.");
            }
        );
    };

    /** Leaves the chat: hangs up any call, then returns to the previous page (or a sensible home when the chat was opened directly from a link). */
    const leaveChat = () => {
        call.hangUp();
        if (window.history.length > 1) {
            router.back();
            return;
        }
        router.push(sessionData?.role === "OWNER" ? "/dashboard" : "/");
    };

    /** After a call that did not happen: close the call screen and put the cursor in the message box. */
    const leaveMessageInstead = () => {
        call.dismiss();
        // Wait for the call screen to unmount; focusing earlier is undone when it closes.
        window.setTimeout(() => messageInputRef.current?.focus(), 0);
    };

    const confirmBlock = async () => {
        setIsBlocking(true);
        try {
            closedByMe.current = true;
            await blockScanner(token);
            setShowBlockConfirm(false);
            notify.success("Blocked. This chat is now closed.");
        } catch (err) {
            closedByMe.current = false;
            notify.error(getApiErrorMessage(err, "Could not block this person"));
        } finally {
            setIsBlocking(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-paper flex items-center justify-center">
                <Spin size="large" />
            </div>
        );
    }

    if (error && !sessionData) {
        return (
            <div className="min-h-screen bg-paper flex items-center justify-center p-4">
                <Card className="max-w-md w-full">
                    <Result status="warning" title="Chat unavailable" subTitle={error} extra={<Button type="primary" onClick={() => router.push("/")}>Go home</Button>} />
                </Card>
            </div>
        );
    }

    const isOwner = sessionData?.role === "OWNER";
    const chatClosed = !!error || !isConnected;
    const plate = sessionData?.vehicle?.registrationNumber;

    const role = sessionData?.role ?? "SCANNER";
    const callsAllowed = !!sessionData?.callsAllowed;

    return (
        <div className="flex h-[100dvh] flex-col bg-paper">
            <ChatHeader
                isOwner={isOwner}
                plate={plate}
                isPeerOnline={isPeerOnline}
                callsAllowed={callsAllowed}
                callDisabled={chatClosed}
                onBack={leaveChat}
                onCall={call.start}
                onBlock={isOwner && !error ? () => setShowBlockConfirm(true) : undefined}
            />

            <MessageList messages={messages} role={role} canCallBack={callsAllowed && !chatClosed} onCallBack={call.start} endRef={messagesEndRef}>
                {!isOwner && !callRequested && <p className="my-3 text-center text-sm text-text-dim">Your message has been sent to the owner. They will see it and reply here.</p>}
                {!isOwner && callRequested && callsAllowed && !chatClosed && (
                    <CallReadyCard
                        onStart={() => {
                            setCallRequested(false);
                            call.start();
                        }}
                    />
                )}
            </MessageList>

            <input type="file" ref={fileInputRef} accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
            <ChatComposer
                value={inputValue}
                onChange={setInputValue}
                onSubmit={() => sendMessage()}
                disabled={!!error || !isConnected}
                placeholder={error ? "This chat has ended" : "Type a message..."}
                onPickPhoto={() => fileInputRef.current?.click()}
                uploadingPhoto={isUploading}
                onShareLocation={handleLocationShare}
                inputRef={messageInputRef}
                ownerTools={
                    isOwner
                        ? {
                              onSuggest: showSuggestions,
                              onTranslate: showTranslation,
                              suggesting: assist.suggest.isPending,
                              translating: assist.translate.isPending,
                              suggestions,
                              translation,
                              onSendSuggestion: sendSuggestion,
                              onClearTranslation: () => setTranslation(null),
                          }
                        : undefined
                }
            />

            <CallModal
                call={call}
                isOwner={isOwner}
                isPeerOnline={isPeerOnline}
                onLeaveMessage={leaveMessageInstead}
                onBlock={isOwner ? () => setShowBlockConfirm(true) : undefined}
            />

            <Modal
                open={showBlockConfirm}
                title="Block this person?"
                okText="Block"
                okButtonProps={{ danger: true, loading: isBlocking }}
                onOk={confirmBlock}
                onCancel={() => setShowBlockConfirm(false)}
            >
                <p className="text-text-dim">This chat closes for good and they can no longer message or call you through it.</p>
            </Modal>

            <Modal
                open={showLocationConfirm}
                title="Send your location?"
                okText="Send location"
                onOk={confirmLocationSend}
                onCancel={() => setShowLocationConfirm(false)}
            >
                <p className="text-text-dim">This sends your current GPS position to the other person in this chat.</p>
            </Modal>
        </div>
    );
}
