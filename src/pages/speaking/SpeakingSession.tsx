import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Device } from '@capacitor/device';
import { SpeakingCall } from '@/desk/english';

// Setup WebRTC config
const rtcConfig = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export default function SpeakingSession() {
    const { sessionId } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();

    // Session State
    const [sessionData, setSessionData] = useState<any>(null);
    const [role, setRole] = useState<'interviewer' | 'candidate' | 'observer'>('observer');
    const [connectionStatus, setConnectionStatus] = useState('Initializing...');

    // Media State
    const localVideoRef = useRef<HTMLVideoElement>(null);
    const remoteVideoRef = useRef<HTMLVideoElement>(null);
    const [isMuted, setIsMuted] = useState(false);
    const [isVideoOff, setIsVideoOff] = useState(false);
    const peerConnection = useRef<RTCPeerConnection | null>(null);
    const localStream = useRef<MediaStream | null>(null);
    const signalingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

    // Scoring State (Interviewer Only)
    const [scores, setScores] = useState({ fluency: 6.0, vocab: 6.0, grammar: 6.0, pron: 6.0 });
    const [permissionError, setPermissionError] = useState<string | null>(null);

    useEffect(() => {
        if (!sessionId || !user) return;
        initializeSession();
        return () => cleanupSession();
    }, [sessionId, user]);

    const initializeSession = async () => {
        try {
            // 1. Fetch Session Data
            const { data, error } = await supabase.from('speaking_sessions').select('*').eq('id', sessionId).single();
            if (error) throw error;
            setSessionData(data);

            // 2. Determine Role
            const session = data as any;
            if (user?.id === session.interviewer_id) setRole('interviewer');
            else if (user?.id === session.candidate_id) setRole('candidate');

            // 3. Initialize Media
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error("Camera/Microphone access is only available in secure contexts (HTTPS or localhost).");
            }

            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            localStream.current = stream;
            if (localVideoRef.current) localVideoRef.current.srcObject = stream;
            setPermissionError(null);

            // 4. Setup Peer Connection
            setupWebRTC(session.interviewer_id === user?.id);

        } catch (err: any) {
            console.error(err);
            const info = await Device.getInfo();
            if (info.platform !== 'web') {
                setPermissionError("Camera/Microphone access was denied. Please check your app permissions in Settings.");
            } else {
                setPermissionError(err.message);
            }
            toast({ title: 'Hardware Error', description: "Permission denied. Tap the retry button.", variant: 'destructive' });
        }
    };

    const setupWebRTC = (isInitiator: boolean) => {
        const pc = new RTCPeerConnection(rtcConfig);
        peerConnection.current = pc;

        // Add Local Tracks
        localStream.current?.getTracks().forEach(track => pc.addTrack(track, localStream.current!));

        // Handle Remote Stream
        pc.ontrack = (event) => {
            if (remoteVideoRef.current) {
                remoteVideoRef.current.srcObject = event.streams[0];
            }
        };

        // Handle ICE Candidates
        pc.onicecandidate = (event) => {
            if (event.candidate) {
                sendSignal('ice-candidate', event.candidate);
            }
        };

        pc.onconnectionstatechange = () => setConnectionStatus(pc.connectionState);

        // Listen for Signaling — store channel in ref for proper cleanup
        const channel = supabase.channel(`speaking_${sessionId}`)
            .on('broadcast', { event: 'signal' }, async ({ payload }) => {
                if (!peerConnection.current) return;

                if (payload.type === 'offer' && !isInitiator) {
                    await pc.setRemoteDescription(new RTCSessionDescription(payload.data));
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    sendSignal('answer', answer);
                } else if (payload.type === 'answer' && isInitiator) {
                    await pc.setRemoteDescription(new RTCSessionDescription(payload.data));
                } else if (payload.type === 'ice-candidate') {
                    await pc.addIceCandidate(new RTCIceCandidate(payload.data));
                } else if (payload.type === 'swap-roles') {
                    setRole(prev => prev === 'interviewer' ? 'candidate' : 'interviewer');
                    toast({
                        title: 'Roles Swapped',
                        description: `You are now the ${role === 'interviewer' ? 'Candidate' : 'Interviewer'}`
                    });
                }
            })
            .subscribe(async (status) => {
                if (status === 'SUBSCRIBED' && isInitiator) {
                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);
                    sendSignal('offer', offer);
                }
            });
        signalingChannelRef.current = channel;
    };

    const sendSignal = async (type: string, data: any) => {
        const ch = signalingChannelRef.current;
        if (!ch) return;
        await ch.send({
            type: 'broadcast',
            event: 'signal',
            payload: { type, data }
        });
    };

    const cleanupSession = () => {
        localStream.current?.getTracks().forEach(track => track.stop());
        peerConnection.current?.close();
        if (signalingChannelRef.current) {
            supabase.removeChannel(signalingChannelRef.current);
            signalingChannelRef.current = null;
        }
    };

    const handleSwapRoles = () => {
        sendSignal('swap-roles', {});
        setRole(prev => prev === 'interviewer' ? 'candidate' : 'interviewer');
    };

    const handleLeave = () => {
        cleanupSession();
        navigate('/speaking');
    };

    const sendScores = async () => {
        try {
            const { error } = await supabase.from('speaking_scores').insert({
                session_id: sessionId,
                scorer_id: user?.id,
                candidate_id: sessionData?.candidate_id === user?.id ? sessionData?.interviewer_id : sessionData?.candidate_id,
                fluency_score: scores.fluency,
                vocabulary_score: scores.vocab,
                grammar_score: scores.grammar,
                pronunciation_score: scores.pron,
                overall_score: Number(((scores.fluency + scores.vocab + scores.grammar + scores.pron) / 4).toFixed(1))
            });
            if (error) throw error;
            toast({ title: 'Evaluation Recorded', description: 'Swapping roles for the next phase...' });
            handleSwapRoles();
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to save scores', variant: 'destructive' });
        }
    };

    return (
        <SpeakingCall asking={role === 'interviewer'} status={connectionStatus} problem={permissionError} onRetry={initializeSession}
            mine={localVideoRef} other={remoteVideoRef}
            muted={isMuted} onMute={() => { localStream.current?.getAudioTracks().forEach(t => t.enabled = !t.enabled); setIsMuted(!isMuted); }}
            dark={isVideoOff} onDark={() => { localStream.current?.getVideoTracks().forEach(t => t.enabled = !t.enabled); setIsVideoOff(!isVideoOff); }}
            scores={scores} onScore={(k, v) => setScores(p => ({ ...p, [k]: v }))} onSend={sendScores} onSwap={handleSwapRoles} onLeave={handleLeave} />
    );
}
