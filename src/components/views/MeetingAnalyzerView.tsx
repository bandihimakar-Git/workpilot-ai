import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  CloudCheck,
  CloudOff,
  Download,
  FileText,
  FileUp,
  Loader2,
  Mail,
  Mic,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { DEMO_SAMPLE_TRANSCRIPTS } from '../../data/demoWorkspace';
import { downloadMeetingAnalysisPdf, downloadMeetingAnalysisTxt } from '../../lib/exportUtils';
import { makeMeetingId } from '../../lib/firestoreWorkspace';
import { RISK_CATEGORY_LABELS } from '../../lib/priorityUtils';
import { MeetingScoreCard } from '../MeetingScoreCard';
import { RiskCard } from '../RiskCard';
import type {
  ActionItemDraft,
  MeetingIntelligenceScore,
  MeetingRisk,
  RiskCategory,
  RiskSource,
  TaskPriority,
} from '../../types/workpilot';

const MAX_TITLE_LEN = 140;
const MAX_DEPT_LEN = 80;
const MAX_TRANSCRIPT_LEN = 100_000;
const MIN_TRANSCRIPT_LEN = 20;
const MAX_FILE_BYTES = 200 * 1024;
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

type AnalyzerMode = 'live' | 'demo';
type InputMethod = 'paste' | 'upload' | 'live';

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEPARTMENT_SUGGESTIONS = [
  'Operations',
  'Engineering',
  'Product',
  'Finance',
  'Security',
  'Customer Success',
  'Sales',
  'Legal',
  'Human Resources',
  'Executive',
  'General',
];

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Unable to encode recorded audio.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio buffer.'));
    reader.readAsDataURL(blob);
  });
}

export function MeetingAnalyzerView() {
  const {
    workspace,
    isDemoMode,
    user,
    logout,
    exitDemoToAuth,
    analyzeMeeting,
    transcribeAudio,
    saveMeeting,
    updateMeeting,
    convertMeetingTasks,
    openMeetingInHistory,
    openEmailGeneratorForMeeting,
    setActiveSection,
    findSavedMeetingByTranscript,
  } = useWorkspace();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Live microphone refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const liveInterimRef = useRef<string>('');
  const liveFinalRef = useRef<string>('');

  // Mode & Input Tabs
  const [analyzerMode, setAnalyzerMode] = useState<AnalyzerMode>(isDemoMode ? 'demo' : 'live');
  const [inputMethod, setInputMethod] = useState<InputMethod>('paste');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(DEMO_SAMPLE_TRANSCRIPTS[0].id);

  // Meeting Metadata & Transcript (leave date blank by default so missing dates stay Not Specified)
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [department, setDepartment] = useState('Operations');
  const [transcript, setTranscript] = useState('');
  const [uploadedFileMeta, setUploadedFileMeta] = useState<{ name: string; sizeBytes: number } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Live Audio Capture State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveCaptionPreview, setLiveCaptionPreview] = useState('');
  const [transcribingAudio, setTranscribingAudio] = useState(false);
  const [lastRecordedAudio, setLastRecordedAudio] = useState<{ base64: string; mimeType: string } | null>(null);
  const [audioStatusMessage, setAudioStatusMessage] = useState<string | null>(null);

  // Async Execution States
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cloudSaveState, setCloudSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [cloudSaveError, setCloudSaveError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canRetryAnalysis, setCanRetryAnalysis] = useState(false);
  const [canRetryTranscription, setCanRetryTranscription] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [analysisStage, setAnalysisStage] = useState<string>('');
  const [reusedFromMeetingId, setReusedFromMeetingId] = useState<string | null>(null);

  // Editable Structured Analysis State
  const [hasAnalysis, setHasAnalysis] = useState(false);
  const [analysisRunId, setAnalysisRunId] = useState(0);
  const [analyzedWithMode, setAnalyzedWithMode] = useState<AnalyzerMode>('live');
  const [analysisApproved, setAnalysisApproved] = useState(false);
  const [savedMeetingId, setSavedMeetingId] = useState<string | null>(null);
  const pendingMeetingIdRef = useRef<string | null>(null);
  const saveInFlightRef = useRef<boolean>(false);

  const [summary, setSummary] = useState('');
  const [editingSummary, setEditingSummary] = useState(false);
  const [participantsText, setParticipantsText] = useState('');
  const [topics, setTopics] = useState<string[]>([]);
  const [decisions, setDecisions] = useState<string[]>([]);
  const [actionItems, setActionItems] = useState<ActionItemDraft[]>([]);
  const [unresolvedQuestions, setUnresolvedQuestions] = useState<string[]>([]);
  const [risks, setRisks] = useState<MeetingRisk[]>([]);
  const [followUpActions, setFollowUpActions] = useState<string[]>([]);
  const [intelligenceScore, setIntelligenceScore] = useState<MeetingIntelligenceScore | undefined>(undefined);

  // Keep analyzer mode synchronized with top-level auth/demo transition
  useEffect(() => {
    setAnalyzerMode(isDemoMode ? 'demo' : 'live');
  }, [isDemoMode]);

  // Auto-scroll cleanly to generated results after successful analysis
  useEffect(() => {
    if (hasAnalysis && analysisRunId > 0) {
      const raf = window.requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [hasAnalysis, analysisRunId]);

  const stopRecordingHardware = () => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (meterFrameRef.current !== null) {
      window.cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      speechRecognitionRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    setAudioLevel(0);
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      stopRecordingHardware();
    };
  }, []);

  const handleModeChange = (nextMode: AnalyzerMode) => {
    if (nextMode === analyzerMode) return;
    setAnalyzerMode(nextMode);
    setError(null);
    setCanRetryAnalysis(false);
    setCanRetryTranscription(false);
    setStatusMessage(null);
    // Prevent mixing demo output with live AI output when switching modes
    if (hasAnalysis && analyzedWithMode !== nextMode) {
      setHasAnalysis(false);
      setAnalysisApproved(false);
      setSavedMeetingId(null);
    }
  };

  const applyDemoPreset = (presetId: string) => {
    const preset = DEMO_SAMPLE_TRANSCRIPTS.find((p) => p.id === presetId) || DEMO_SAMPLE_TRANSCRIPTS[0];
    setSelectedPresetId(preset.id);
    setTitle(preset.title);
    setDepartment(preset.department);
    setDate(preset.date);
    setTranscript(preset.transcript);
    setUploadedFileMeta(null);
    setSavedMeetingId(null);
    setError(null);
    setCanRetryAnalysis(false);
    setStatusMessage(null);
  };

  const processUploadedFile = (file: File) => {
    setError(null);
    setCanRetryAnalysis(false);
    setStatusMessage(null);

    const hasTxtExt = file.name.toLowerCase().endsWith('.txt');
    const validMime = !file.type || file.type === 'text/plain';
    if (!hasTxtExt || !validMime) {
      setError('Invalid file type. Only plain text (.txt) transcript files are accepted.');
      return;
    }
    if (file.size === 0) {
      setError('The uploaded .txt file is empty.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(`File exceeds the ${Math.round(MAX_FILE_BYTES / 1024)}KB limit.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.includes('\u0000')) {
        setError('Uploaded file contains unsupported binary data.');
        return;
      }
      if (!content.trim()) {
        setError('The uploaded .txt file does not contain readable text.');
        return;
      }
      if (content.length > MAX_TRANSCRIPT_LEN) {
        setError(
          `Uploaded transcript has ${content.length.toLocaleString()} characters, exceeding the ${MAX_TRANSCRIPT_LEN.toLocaleString()} character limit.`
        );
        return;
      }
      setTranscript(content);
      setUploadedFileMeta({ name: file.name, sizeBytes: file.size });
      setSavedMeetingId(null);
      setStatusMessage(`Loaded "${file.name}" (${content.length.toLocaleString()} characters).`);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.txt$/i, '').replace(/[_-]+/g, ' ').slice(0, MAX_TITLE_LEN));
      }
    };
    reader.onerror = () => setError('Unable to read the uploaded file.');
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const runServerTranscription = async (base64: string, mimeType: string, fallbackSpeechText: string) => {
    setTranscribingAudio(true);
    setCanRetryTranscription(false);
    setError(null);
    setAudioStatusMessage('Generating transcript from recorded microphone audio...');
    try {
      const generated = await transcribeAudio(base64, mimeType);
      const finalChunk = (generated || fallbackSpeechText).trim();
      if (!finalChunk) {
        setError('No spoken words were detected in the recording. Check your microphone and try speaking clearly.');
        setAudioStatusMessage(null);
        return;
      }
      setTranscript((prev) => {
        const cleanPrev = prev.trim();
        return cleanPrev ? `${cleanPrev}\n\n${finalChunk}` : finalChunk;
      });
      setLastRecordedAudio(null);
      setAudioStatusMessage('Live microphone transcript generated. Review or analyze below.');
      setSavedMeetingId(null);
    } catch (err) {
      if (fallbackSpeechText.trim()) {
        setTranscript((prev) => {
          const cleanPrev = prev.trim();
          return cleanPrev ? `${cleanPrev}\n\n${fallbackSpeechText.trim()}` : fallbackSpeechText.trim();
        });
        setAudioStatusMessage('Used live browser speech capture because server audio transcription failed.');
      } else {
        setAudioStatusMessage(null);
      }
      setError(err instanceof Error ? err.message : 'Unable to transcribe recorded audio.');
      setCanRetryTranscription(true);
    } finally {
      setTranscribingAudio(false);
    }
  };

  const startLiveRecording = async () => {
    setError(null);
    setStatusMessage(null);
    setAudioStatusMessage(null);
    setCanRetryTranscription(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone capture is not supported in this browser or context.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      liveInterimRef.current = '';
      liveFinalRef.current = '';
      setLiveCaptionPreview('');
      setRecordingSeconds(0);

      // Audio input level visualizer
      try {
        const AudioContextCtor =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioContextCtor) {
          const audioCtx = new AudioContextCtor();
          audioCtxRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tickMeter = () => {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
              sum += dataArray[i];
            }
            const avg = sum / Math.max(1, dataArray.length);
            setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
            meterFrameRef.current = window.requestAnimationFrame(tickMeter);
          };
          tickMeter();
        }
      } catch {
        // Non-fatal if AudioContext cannot start
      }

      // Optional real-time browser speech captions while recording
      const SpeechRecCtor = (
        window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).SpeechRecognition ||
        (
          window as unknown as {
            webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
          }
        ).webkitSpeechRecognition;

      if (SpeechRecCtor) {
        try {
          const recognition = new SpeechRecCtor();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.lang = 'en-US';
          recognition.onresult = (event) => {
            let finalText = liveFinalRef.current;
            let interimText = '';
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
              const seg = event.results[i][0]?.transcript || '';
              if (event.results[i].isFinal) {
                finalText = `${finalText} ${seg}`.trim();
              } else {
                interimText = `${interimText} ${seg}`.trim();
              }
            }
            liveFinalRef.current = finalText;
            liveInterimRef.current = interimText;
            setLiveCaptionPreview(`${finalText} ${interimText}`.trim());
          };
          recognition.onerror = () => {
            // Audio blob transcription still handles full capture
          };
          recognition.start();
          speechRecognitionRef.current = recognition;
        } catch {
          speechRecognitionRef.current = null;
        }
      }

      // MediaRecorder setup for full audio capture
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const supportedType =
        typeof MediaRecorder !== 'undefined'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      if (typeof MediaRecorder === 'undefined') {
        stopRecordingHardware();
        setError('MediaRecorder is unavailable in this browser.');
        return;
      }

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || supportedType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const capturedSpeech = `${liveFinalRef.current} ${liveInterimRef.current}`.trim();
        stopRecordingHardware();

        if (blob.size > MAX_AUDIO_BYTES) {
          setError('Recording exceeds the 5MB audio segment limit. Please record shorter segments.');
          return;
        }

        const canUseGeminiTranscribe = !isDemoMode && Boolean(user?.emailVerified) && analyzerMode === 'live';

        if (!canUseGeminiTranscribe) {
          if (capturedSpeech) {
            setTranscript((prev) => {
              const cleanPrev = prev.trim();
              return cleanPrev ? `${cleanPrev}\n\n${capturedSpeech}` : capturedSpeech;
            });
            setAudioStatusMessage('Live speech transcript captured in browser. Review or analyze below.');
          } else {
            setAudioStatusMessage(
              'Microphone recording completed. Browser live speech capture did not detect text, and Gemini cloud audio transcription is available in verified Live AI Mode.'
            );
          }
          return;
        }

        if (blob.size < 400) {
          if (capturedSpeech) {
            setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n\n${capturedSpeech}` : capturedSpeech));
            setAudioStatusMessage('Captured live browser speech transcript.');
          } else {
            setError('Recorded audio was too short. Please record a few seconds of speech.');
          }
          return;
        }

        try {
          const base64 = await blobToBase64(blob);
          setLastRecordedAudio({ base64, mimeType });
          await runServerTranscription(base64, mimeType, capturedSpeech);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to prepare recorded audio.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setIsRecording(true);
      setAudioStatusMessage('Recording live meeting audio... Speak clearly into your microphone.');
      timerIntervalRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      stopRecordingHardware();
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setError('Microphone permission was denied. Please allow microphone access in your browser settings and retry.');
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setError('No microphone device was detected. Connect a microphone or use Paste / Upload Transcript.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to start microphone recording.');
      }
    }
  };

  const stopLiveRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      stopRecordingHardware();
    }
  };

  const persistMeetingToCloud = async (
    meetingId: string,
    payload: ReturnType<typeof buildNormalizedPayload>
  ): Promise<string | null> => {
    if (saveInFlightRef.current) return null;
    saveInFlightRef.current = true;
    setCloudSaveState('saving');
    setCloudSaveError(null);
    try {
      const saved = await saveMeeting(payload, meetingId);
      setSavedMeetingId(saved.id);
      pendingMeetingIdRef.current = saved.id;
      setCloudSaveState('saved');
      return saved.id;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to save meeting to Cloud Firestore.';
      setCloudSaveState('error');
      setCloudSaveError(message);
      return null;
    } finally {
      saveInFlightRef.current = false;
    }
  };

  const handleRunDemoExtraction = async () => {
    setError(null);
    setCanRetryAnalysis(false);
    setStatusMessage(null);
    setCloudSaveState('idle');
    setCloudSaveError(null);
    pendingMeetingIdRef.current = null;

    const preset = DEMO_SAMPLE_TRANSCRIPTS.find((p) => p.id === selectedPresetId) || DEMO_SAMPLE_TRANSCRIPTS[0];
    const hasCustomText = transcript.trim().length >= MIN_TRANSCRIPT_LEN;
    const isUsingPresetTranscript =
      !hasCustomText ||
      DEMO_SAMPLE_TRANSCRIPTS.some((p) => p.transcript.trim() === transcript.trim());

    const activePreset = isUsingPresetTranscript
      ? DEMO_SAMPLE_TRANSCRIPTS.find((p) => p.transcript.trim() === transcript.trim()) || preset
      : null;

    const effectiveTitle = activePreset ? activePreset.title : title.trim() || 'Demo Sample Meeting';
    const effectiveDate = activePreset ? activePreset.date : date.trim() || 'Not Specified';
    const effectiveDept = activePreset ? activePreset.department : department.trim() || 'General';
    const effectiveTranscript = activePreset ? activePreset.transcript : transcript.trim();

    if (activePreset) {
      setSelectedPresetId(activePreset.id);
      setTitle(activePreset.title);
      setDepartment(activePreset.department);
      setDate(activePreset.date);
      setTranscript(activePreset.transcript);
    }

    setAnalyzing(true);
    try {
      const result = await analyzeMeeting({
        title: effectiveTitle,
        date: effectiveDate,
        department: effectiveDept,
        transcript: effectiveTranscript,
        presetId: activePreset?.id,
        forceDemo: true,
      });

      if (!activePreset && !title.trim() && result.suggestedTitle) {
        setTitle(result.suggestedTitle);
      }

      setSummary(result.summary);
      setEditingSummary(false);
      setParticipantsText(result.participants.length ? result.participants.join(', ') : 'Not Specified');
      setTopics(result.topics);
      setDecisions(result.decisions);
      setActionItems(result.actionItems);
      setUnresolvedQuestions(result.unresolvedQuestions);
      setRisks(result.risks);
      setFollowUpActions(result.followUpActions);
      setIntelligenceScore(result.intelligenceScore);
      setHasAnalysis(true);
      setAnalyzedWithMode('demo');
      setAnalysisApproved(false);
      setSavedMeetingId(null);
      setAnalysisRunId((n) => n + 1);
      setStatusMessage(
        isDemoMode
          ? `Demo sample extraction completed for "${effectiveTitle}".`
          : `Demo sample preview ready for "${effectiveTitle}". Demo data is not saved to Cloud Firestore.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sample extraction failed.');
      setCanRetryAnalysis(true);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyzeWithGemini = async (forceFresh = false) => {
    setError(null);
    setCanRetryAnalysis(false);
    setStatusMessage(null);
    setCloudSaveState('idle');
    setCloudSaveError(null);
    setSavedMeetingId(null);
    setReusedFromMeetingId(null);

    if (isDemoMode || !user?.emailVerified) {
      setError('Live Gemini AI analysis requires signing in with a verified account.');
      return;
    }

    const trimmedTranscript = transcript.trim();
    const userEnteredTitle = title.trim().slice(0, MAX_TITLE_LEN);
    const meetingDept = department.trim().slice(0, MAX_DEPT_LEN) || 'General';
    const meetingDate = date.trim() || 'Not Specified';

    if (trimmedTranscript.length < MIN_TRANSCRIPT_LEN) {
      setError(`Please enter, upload, or record at least ${MIN_TRANSCRIPT_LEN} characters of meeting transcript.`);
      return;
    }
    if (trimmedTranscript.length > MAX_TRANSCRIPT_LEN) {
      setError(`Transcript cannot exceed ${MAX_TRANSCRIPT_LEN.toLocaleString()} characters.`);
      return;
    }
    if (trimmedTranscript.includes('\u0000')) {
      setError('Transcript contains invalid binary characters.');
      return;
    }

    // Reuse previously saved Cloud Firestore analysis if the exact transcript was already analyzed
    if (!forceFresh) {
      const existing = findSavedMeetingByTranscript(trimmedTranscript);
      if (existing) {
        setTitle(existing.title);
        setDepartment(existing.department);
        setDate(existing.date === 'Not Specified' ? '' : existing.date);
        setSummary(existing.summary);
        setEditingSummary(false);
        setParticipantsText(
          existing.participants.length ? existing.participants.join(', ') : 'Not Specified'
        );
        setTopics(existing.topics);
        setDecisions(existing.decisions);
        setActionItems(existing.actionItems);
        setUnresolvedQuestions(existing.unresolvedQuestions);
        setRisks(existing.risks);
        setFollowUpActions(existing.followUpActions);
        setIntelligenceScore(existing.intelligenceScore);
        setHasAnalysis(true);
        setAnalyzedWithMode('live');
        setAnalysisApproved(true);
        setSavedMeetingId(existing.id);
        setReusedFromMeetingId(existing.id);
        setCloudSaveState('saved');
        setAnalysisRunId((n) => n + 1);
        setStatusMessage(
          `Reused previously saved analysis for "${existing.title}" from Cloud Firestore — no extra Gemini AI quota used.`
        );
        return;
      }
    }

    // Generate one unique meeting ID for this analysis run to guarantee idempotent automatic saving
    const runMeetingId = makeMeetingId();
    pendingMeetingIdRef.current = runMeetingId;

    setAnalyzing(true);
    setAnalysisStage('Step 1/2 · Analyzing transcript with Gemini AI...');
    let analysisResult;
    try {
      analysisResult = await analyzeMeeting({
        title: userEnteredTitle,
        date: meetingDate,
        department: meetingDept,
        transcript: trimmedTranscript,
        forceDemo: false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze transcript with Gemini AI.');
      setCanRetryAnalysis(true);
      setAnalysisStage('');
      setAnalyzing(false);
      return;
    }

    const resolvedTitle =
      (userEnteredTitle || analysisResult.suggestedTitle || 'Analyzed Meeting').slice(0, MAX_TITLE_LEN);
    const resolvedParticipants = analysisResult.participants.length
      ? analysisResult.participants
      : ['Not Specified'];

    if (!userEnteredTitle) {
      setTitle(resolvedTitle);
    }
    if (!department.trim()) {
      setDepartment(meetingDept);
    }

    setSummary(analysisResult.summary);
    setEditingSummary(false);
    setParticipantsText(resolvedParticipants.join(', '));
    setTopics(analysisResult.topics);
    setDecisions(analysisResult.decisions);
    setActionItems(analysisResult.actionItems);
    setUnresolvedQuestions(analysisResult.unresolvedQuestions);
    setRisks(analysisResult.risks);
    setFollowUpActions(analysisResult.followUpActions);
    setIntelligenceScore(analysisResult.intelligenceScore);
    setHasAnalysis(true);
    setAnalyzedWithMode('live');
    setAnalysisApproved(true);
    setAnalysisRunId((n) => n + 1);
    setAnalyzing(false);

    // Immediately and automatically save the analyzed meeting to Cloud Firestore
    const payload = {
      title: resolvedTitle,
      date: meetingDate,
      department: meetingDept,
      rawTranscript: trimmedTranscript.slice(0, MAX_TRANSCRIPT_LEN),
      summary: analysisResult.summary.trim() || 'Not Specified',
      participants: resolvedParticipants,
      topics: analysisResult.topics.map((t) => t.trim()).filter(Boolean),
      decisions: analysisResult.decisions.map((d) => d.trim()).filter(Boolean),
      actionItems: analysisResult.actionItems
        .filter((a) => a.title.trim().length > 0)
        .map((a) => ({
          ...a,
          title: a.title.trim(),
          owner: a.owner.trim() || 'Not Specified',
          deadline: a.deadline.trim() || 'Not Specified',
          ...(a.priorityReason?.trim() ? { priorityReason: a.priorityReason.trim() } : {}),
        })),
      unresolvedQuestions: analysisResult.unresolvedQuestions.map((q) => q.trim()).filter(Boolean),
      risks: analysisResult.risks
        .map((r) => ({
          description: r.description.trim(),
          severity: r.severity,
          ...(r.category ? { category: r.category } : {}),
          ...(r.source ? { source: r.source } : {}),
          ...(r.evidence?.trim() ? { evidence: r.evidence.trim() } : {}),
          ...(r.recommendedAction?.trim() ? { recommendedAction: r.recommendedAction.trim() } : {}),
        }))
        .filter((r) => r.description.length > 0),
      followUpActions: analysisResult.followUpActions.map((f) => f.trim()).filter(Boolean),
      ...(analysisResult.intelligenceScore ? { intelligenceScore: analysisResult.intelligenceScore } : {}),
    };

    setAnalysisStage('Step 2/2 · Saving automatically to Cloud Firestore...');
    const savedId = await persistMeetingToCloud(runMeetingId, payload);
    setAnalysisStage('');
    if (savedId) {
      setStatusMessage(
        `Gemini AI analyzed "${resolvedTitle}" and automatically saved it to Cloud Firestore.`
      );
    } else {
      setStatusMessage(
        `Gemini AI analyzed "${resolvedTitle}". Automatic cloud saving failed — your analysis is preserved below. Click Retry Save.`
      );
    }
  };

  const handleAnalyzePrimary = () => {
    if (analyzerMode === 'demo') {
      void handleRunDemoExtraction();
    } else {
      void handleAnalyzeWithGemini();
    }
  };

  const buildNormalizedPayload = () => {
    const cleanParticipants = participantsText
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    const cleanTopics = topics.map((t) => t.trim()).filter(Boolean);
    const cleanDecisions = decisions.map((d) => d.trim()).filter(Boolean);
    const cleanQuestions = unresolvedQuestions.map((q) => q.trim()).filter(Boolean);
    const cleanFollowUps = followUpActions.map((f) => f.trim()).filter(Boolean);
    const cleanRisks: MeetingRisk[] = risks
      .map((r) => ({
        description: r.description.trim(),
        severity: r.severity,
        ...(r.category ? { category: r.category } : {}),
        ...(r.source ? { source: r.source } : {}),
        ...(r.evidence?.trim() ? { evidence: r.evidence.trim() } : {}),
        ...(r.recommendedAction?.trim() ? { recommendedAction: r.recommendedAction.trim() } : {}),
      }))
      .filter((r) => r.description.length > 0);
    const cleanActionItems: ActionItemDraft[] = actionItems
      .filter((a) => a.title.trim().length > 0)
      .map((a) => ({
        ...a,
        title: a.title.trim(),
        owner: a.owner.trim() || 'Not Specified',
        deadline: a.deadline.trim() || 'Not Specified',
        ...(a.priorityReason?.trim() ? { priorityReason: a.priorityReason.trim() } : {}),
      }));

    return {
      title: title.trim().slice(0, MAX_TITLE_LEN) || 'Untitled Meeting',
      date: date.trim() || 'Not Specified',
      department: department.trim().slice(0, MAX_DEPT_LEN) || 'General',
      rawTranscript: transcript.slice(0, MAX_TRANSCRIPT_LEN),
      summary: summary.trim(),
      participants: cleanParticipants.length ? cleanParticipants : ['Not Specified'],
      topics: cleanTopics,
      decisions: cleanDecisions,
      actionItems: cleanActionItems,
      unresolvedQuestions: cleanQuestions,
      risks: cleanRisks,
      followUpActions: cleanFollowUps,
      ...(intelligenceScore ? { intelligenceScore } : {}),
    };
  };

  // Prevent demo sample results from being written into a real user's Firestore workspace
  const isDemoPreviewOnRealAccount = !isDemoMode && analyzedWithMode === 'demo';

  const handleRetryCloudSave = async () => {
    if (isDemoPreviewOnRealAccount || isDemoMode) return;
    const targetId = pendingMeetingIdRef.current || makeMeetingId();
    pendingMeetingIdRef.current = targetId;
    setError(null);
    const payload = buildNormalizedPayload();
    const savedId = await persistMeetingToCloud(targetId, payload);
    if (savedId) {
      setStatusMessage(`Meeting "${payload.title}" saved to Cloud Firestore.`);
    }
  };

  const handleSave = async (alsoConvertTasks: boolean) => {
    setError(null);
    setStatusMessage(null);

    if (isDemoPreviewOnRealAccount) {
      setError('Demo sample previews cannot be saved to your real Firestore workspace. Switch to Live AI Mode to analyze and save real transcripts.');
      return;
    }

    if (!title.trim() || !summary.trim()) {
      setError('Meeting title and executive summary are required before saving.');
      return;
    }
    if (isDemoMode && !analysisApproved) {
      setError('Please check "Approve Analysis for Workspace Storage" before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = buildNormalizedPayload();
      const targetId = savedMeetingId || pendingMeetingIdRef.current || makeMeetingId();
      pendingMeetingIdRef.current = targetId;

      if (!isDemoMode) {
        setCloudSaveState('saving');
        setCloudSaveError(null);
      }

      const saved = savedMeetingId
        ? await updateMeeting(savedMeetingId, payload)
        : await saveMeeting(payload, targetId);

      setSavedMeetingId(saved.id);
      if (!isDemoMode) {
        setCloudSaveState('saved');
      }

      if (alsoConvertTasks) {
        const res = await convertMeetingTasks(saved.id);
        setStatusMessage(
          `Saved "${saved.title}" (${saved.department}) to Meeting History and created ${res.createdCount} linked task(s)${
            res.skippedDuplicates ? ` (${res.skippedDuplicates} duplicates skipped)` : ''
          }.`
        );
      } else {
        setStatusMessage(`Updated "${saved.title}" in Meeting History.`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save meeting.';
      setError(message);
      if (!isDemoMode) {
        setCloudSaveState('error');
        setCloudSaveError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadAnalysis = (format: 'pdf' | 'txt') => {
    const payload = buildNormalizedPayload();
    if (format === 'pdf') {
      downloadMeetingAnalysisPdf(payload);
    } else {
      downloadMeetingAnalysisTxt(payload);
    }
  };

  const addActionItem = () => {
    setActionItems((prev) => [
      ...prev,
      {
        id: `manual_ai_${Date.now()}`,
        title: '',
        owner: 'Not Specified',
        deadline: 'Not Specified',
        priority: 'medium',
        approved: true,
      },
    ]);
  };

  const liveAiBlocked = analyzerMode === 'live' && (isDemoMode || !user?.emailVerified);

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            New Meeting Analyzer
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Capture meetings by pasting text, uploading a .txt transcript, or recording live microphone audio.
          </p>
        </div>

        {/* Separated Live AI Mode vs Demo Mode Switcher */}
        <div
          role="tablist"
          aria-label="Analyzer mode"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#090D1A] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={analyzerMode === 'live'}
            onClick={() => handleModeChange('live')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              analyzerMode === 'live'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Live AI Mode</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={analyzerMode === 'demo'}
            onClick={() => handleModeChange('demo')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
              analyzerMode === 'demo'
                ? 'bg-cyan-600 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Demo Mode</span>
          </button>
        </div>
      </div>

      {/* Explicit Mode Status Banner */}
      {analyzerMode === 'live' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/70 px-5 py-3.5 text-xs text-violet-950 dark:border-violet-900/60 dark:bg-violet-950/25 dark:text-violet-100">
          <div>
            <p className="font-semibold">
              Live AI Mode {isDemoMode ? '— Verification Required' : 'Active'}
            </p>
            <p className="mt-0.5 text-violet-800 dark:text-violet-300">
              {isDemoMode
                ? 'You are currently exploring as a Demo visitor. Sign in with a verified account to analyze your own transcripts with Gemini AI and save records to Cloud Firestore.'
                : 'Analyzes your exact entered, uploaded, or recorded transcript via the server-side Gemini API and stores approved records privately under your account.'}
            </p>
          </div>
          {isDemoMode && (
            <button
              type="button"
              onClick={() => void exitDemoToAuth('register')}
              className="rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-500 shrink-0"
            >
              Create Free Account
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-200 bg-cyan-50/70 px-5 py-3.5 text-xs text-cyan-950 dark:border-cyan-900/60 dark:bg-cyan-950/25 dark:text-cyan-100">
          <div>
            <p className="font-semibold">
              Demo Mode – Sample Data · Precomputed Sample Analysis (Not Live Gemini)
            </p>
            <p className="mt-0.5 text-cyan-800 dark:text-cyan-300">
              {isDemoMode
                ? 'Explore precomputed synthetic meeting extractions safely in memory with zero Gemini API costs and zero Firebase access.'
                : 'Preview precomputed sample extraction cleanly without modifying your real Firestore workspace. Switch to Live AI Mode to analyze and save real meetings.'}
            </p>
          </div>
          {!isDemoMode && (
            <button
              type="button"
              onClick={() => handleModeChange('live')}
              className="rounded-lg border border-cyan-400 bg-white px-3.5 py-2 text-xs font-semibold text-cyan-800 hover:bg-cyan-50 dark:border-cyan-800 dark:bg-[#090D1A] dark:text-cyan-300 shrink-0"
            >
              Switch to Live AI Mode
            </button>
          )}
        </div>
      )}

      {/* Main Meeting Input Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]">
        {/* Demo Sample Selector when in Demo Mode */}
        {analyzerMode === 'demo' && (
          <div className="mb-5 border-b border-slate-200 pb-5 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Select Predefined Demo Sample:
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Click a sample to populate its transcript, or click Run Demo Sample Extraction below.
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {DEMO_SAMPLE_TRANSCRIPTS.map((preset) => {
                const isSelected = selectedPresetId === preset.id && transcript.trim() === preset.transcript.trim();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyDemoPreset(preset.id)}
                    className={`rounded-lg border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-cyan-500 bg-cyan-50/70 dark:border-cyan-500 dark:bg-cyan-950/30'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:hover:bg-slate-800'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{preset.title}</p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {preset.department} · {preset.date} · {preset.transcript.length.toLocaleString()} chars
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Meeting Metadata Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="meeting-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Meeting Title
            </label>
            <input
              id="meeting-title"
              type="text"
              maxLength={MAX_TITLE_LEN}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional — auto-derived from transcript if left blank"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="meeting-department" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Department
            </label>
            <input
              id="meeting-department"
              list="workpilot-departments"
              type="text"
              maxLength={MAX_DEPT_LEN}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g., Operations"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
            <datalist id="workpilot-departments">
              {DEPARTMENT_SUGGESTIONS.map((dept) => (
                <option key={dept} value={dept} />
              ))}
            </datalist>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="meeting-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Meeting Date <span className="font-normal text-slate-400">(optional)</span>
              </label>
              {date && (
                <button
                  type="button"
                  onClick={() => setDate('')}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear
                </button>
              )}
            </div>
            <input
              id="meeting-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
            />
            {!date && (
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Stored as Not Specified if blank
              </p>
            )}
          </div>
        </div>

        {/* 3 Functional Meeting Input Method Tabs */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div role="tablist" aria-label="Transcript input method" className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                role="tab"
                aria-selected={inputMethod === 'paste'}
                onClick={() => setInputMethod('paste')}
                className={`inline-flex min-h-[42px] sm:min-h-[36px] items-center justify-center sm:justify-start gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  inputMethod === 'paste'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <ClipboardPaste className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>1. Paste Transcript</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={inputMethod === 'upload'}
                onClick={() => setInputMethod('upload')}
                className={`inline-flex min-h-[42px] sm:min-h-[36px] items-center justify-center sm:justify-start gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  inputMethod === 'upload'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <FileUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>2. Upload Transcript</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={inputMethod === 'live'}
                onClick={() => setInputMethod('live')}
                className={`inline-flex min-h-[42px] sm:min-h-[36px] items-center justify-center sm:justify-start gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  inputMethod === 'live'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Mic className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>3. Live Meeting</span>
              </button>
            </div>

            {transcript.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTranscript('');
                  setUploadedFileMeta(null);
                  setLiveCaptionPreview('');
                  setAudioStatusMessage(null);
                  setSavedMeetingId(null);
                  pendingMeetingIdRef.current = null;
                  setCloudSaveState('idle');
                  setCloudSaveError(null);
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Clear Transcript
              </button>
            )}
          </div>

          {/* Input Panel 1: Paste Transcript */}
          {inputMethod === 'paste' && (
            <div className="mt-4">
              <label htmlFor="meeting-transcript" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Meeting Transcript
              </label>
              <textarea
                id="meeting-transcript"
                rows={8}
                maxLength={MAX_TRANSCRIPT_LEN}
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  setUploadedFileMeta(null);
                  setSavedMeetingId(null);
                }}
                placeholder="Paste speaker-labeled meeting transcript here. Transcript text is processed strictly as meeting data."
                className="mt-1.5 min-h-[190px] sm:min-h-[220px] w-full resize-y rounded-lg border border-slate-300 bg-white p-3.5 text-base sm:text-sm leading-relaxed text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              />
            </div>
          )}

          {/* Input Panel 2: Upload Transcript (.txt) */}
          {inputMethod === 'upload' && (
            <div className="mt-4 space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleFileDrop}
                className={`flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors ${
                  isDraggingFile
                    ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/30'
                    : 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-[#090D1A]'
                }`}
              >
                <UploadCloud className="h-7 w-7 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                  Drop a plain text (.txt) meeting transcript here
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  UTF-8 plain text files up to 200KB ({MAX_TRANSCRIPT_LEN.toLocaleString()} characters max)
                </p>
                <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500">
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Select .txt File</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/plain"
                    onChange={handleFileInputChange}
                    className="sr-only"
                  />
                </label>
                {uploadedFileMeta && (
                  <p className="mt-3 text-xs font-medium text-cyan-700 dark:text-cyan-400">
                    Loaded: {uploadedFileMeta.name} ({Math.max(1, Math.round(uploadedFileMeta.sizeBytes / 1024))} KB)
                  </p>
                )}
              </div>

              {transcript && (
                <div>
                  <label htmlFor="uploaded-transcript-preview" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Uploaded Transcript Preview (Editable)
                  </label>
                  <textarea
                    id="uploaded-transcript-preview"
                    rows={6}
                    maxLength={MAX_TRANSCRIPT_LEN}
                    value={transcript}
                    onChange={(e) => {
                      setTranscript(e.target.value);
                      setSavedMeetingId(null);
                    }}
                    className="mt-1.5 min-h-[160px] w-full resize-y rounded-lg border border-slate-300 bg-white p-3.5 text-base sm:text-sm leading-relaxed text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* Input Panel 3: Live Meeting (Microphone Audio + Transcript) */}
          {inputMethod === 'live' && (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#090D1A]">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      {isRecording && (
                        <span
                          className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse"
                          aria-hidden="true"
                        />
                      )}
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {isRecording
                          ? 'Live Microphone Capture Active'
                          : transcribingAudio
                          ? 'Transcribing Audio...'
                          : 'Live Meeting Audio Capture'}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {isDemoMode || analyzerMode === 'demo'
                        ? 'Captures microphone audio and live browser speech recognition. Sign in under Live AI Mode for Gemini cloud audio transcription.'
                        : 'Requests microphone permission, shows live browser captions while speaking, and transcribes recorded audio with Gemini AI when stopped.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {formatDuration(recordingSeconds)}
                    </span>

                    {!isRecording ? (
                      <button
                        type="button"
                        disabled={transcribingAudio}
                        onClick={() => void startLiveRecording()}
                        className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
                      >
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Start Recording</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopLiveRecording}
                        className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
                      >
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Stop &amp; Transcribe</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Audio Input Level Bar */}
                {isRecording && (
                  <div className="mt-4 space-y-2">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full bg-cyan-500 transition-[width] duration-100"
                        style={{ width: `${Math.max(4, audioLevel)}%` }}
                      />
                    </div>
                    {liveCaptionPreview && (
                      <p className="rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#11182C] dark:text-slate-200">
                        {liveCaptionPreview}
                      </p>
                    )}
                  </div>
                )}

                {transcribingAudio && (
                  <div className="mt-4 flex items-center gap-2.5 text-xs font-medium text-violet-700 dark:text-violet-300">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Transcribing recorded meeting audio with Gemini AI...</span>
                  </div>
                )}

                {audioStatusMessage && !transcribingAudio && (
                  <p className="mt-3 text-xs font-medium text-cyan-700 dark:text-cyan-400">
                    {audioStatusMessage}
                  </p>
                )}

                {canRetryTranscription && lastRecordedAudio && !transcribingAudio && (
                  <button
                    type="button"
                    onClick={() =>
                      void runServerTranscription(
                        lastRecordedAudio.base64,
                        lastRecordedAudio.mimeType,
                        `${liveFinalRef.current} ${liveInterimRef.current}`.trim()
                      )
                    }
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#11182C] dark:text-slate-200"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry Audio Transcription</span>
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="live-transcript-editor" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Generated Live Transcript (Editable)
                </label>
                <textarea
                  id="live-transcript-editor"
                  rows={6}
                  maxLength={MAX_TRANSCRIPT_LEN}
                  value={transcript}
                  onChange={(e) => {
                    setTranscript(e.target.value);
                    setSavedMeetingId(null);
                  }}
                  placeholder="Recorded audio transcript will appear here. You can also type or edit speaker names before analyzing."
                  className="mt-1.5 min-h-[160px] w-full resize-y rounded-lg border border-slate-300 bg-white p-3.5 text-base sm:text-sm leading-relaxed text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                />
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {transcript.length.toLocaleString()} / {MAX_TRANSCRIPT_LEN.toLocaleString()} characters
            </span>

            <div className="flex w-full sm:w-auto flex-wrap items-center gap-3">
              {analyzerMode === 'demo' ? (
                <button
                  type="button"
                  disabled={analyzing || isRecording || transcribingAudio}
                  onClick={() => void handleRunDemoExtraction()}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 transition-colors"
                >
                  {analyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {analyzing ? 'Loading Demo Extraction...' : 'Run Demo Sample Extraction'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={analyzing || isRecording || transcribingAudio || liveAiBlocked}
                  onClick={() => void handleAnalyzeWithGemini()}
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50 transition-colors"
                >
                  {analyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {analyzing ? 'Analyzing with Gemini AI...' : 'Analyze Meeting with Gemini AI'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Loading Banner */}
        {analyzing && (
          <div
            role="status"
            className="mt-4 flex flex-col gap-2 rounded-lg border border-violet-300 bg-violet-50 px-4 py-3 text-xs font-medium text-violet-900 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-200"
          >
            <div className="flex items-center gap-3">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>
                {analyzerMode === 'demo'
                  ? 'Loading predefined demonstration extraction...'
                  : analysisStage ||
                    'Analyzing transcript with Gemini AI for summary, participants, decisions, tasks, risks, and unresolved questions...'}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-violet-200/80 dark:bg-violet-900/50">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-violet-600 dark:bg-violet-400" />
            </div>
          </div>
        )}

        {/* Error Alert + Retry */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            <span>{error}</span>
            {canRetryAnalysis && !analyzing && (
              <button
                type="button"
                onClick={handleAnalyzePrimary}
                className="inline-flex items-center gap-1.5 rounded-md border border-red-400 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-[#11182C] dark:text-red-300 dark:hover:bg-red-950/60"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Analysis
              </button>
            )}
          </div>
        )}

        {/* Success / Status Message */}
        {statusMessage && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <span>{statusMessage}</span>
            <div className="flex items-center gap-3">
              {reusedFromMeetingId && analyzerMode === 'live' && !analyzing && (
                <button
                  type="button"
                  onClick={() => void handleAnalyzeWithGemini(true)}
                  className="inline-flex items-center gap-1 underline font-semibold hover:no-underline"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Run Fresh Analysis
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveSection('tasks')}
                className="underline font-semibold hover:no-underline"
              >
                Go to Tasks
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('meeting-history')}
                className="underline font-semibold hover:no-underline"
              >
                View History
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Editable Results Review Panel */}
      {hasAnalysis && (
        <div
          ref={resultsRef}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11182C]"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800 lg:flex-row lg:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Review, Edit &amp; Approve Extracted Results
                </h3>
                <span className="text-xs font-medium text-cyan-700 dark:text-cyan-400">
                  · {analyzedWithMode === 'demo' ? 'Demo Sample Output' : 'Live Gemini AI Output'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Missing details are marked <span className="font-semibold">Not Specified</span> rather than guessed. Edit any field before approving.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!savedMeetingId}
                title={
                  savedMeetingId
                    ? 'Draft a professional follow-up email from this meeting'
                    : 'Save the meeting first to draft a follow-up email'
                }
                onClick={() => savedMeetingId && openEmailGeneratorForMeeting(savedMeetingId)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50 dark:border-violet-800/70 dark:bg-violet-950/30 dark:text-violet-300 dark:hover:bg-violet-900/40"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Generate Follow-up Email
              </button>
              <button
                type="button"
                onClick={() => handleDownloadAnalysis('pdf')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => handleDownloadAnalysis('txt')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Download TXT
              </button>
              <button
                type="button"
                disabled={
                  saving ||
                  cloudSaveState === 'saving' ||
                  isDemoPreviewOnRealAccount ||
                  (isDemoMode && !analysisApproved)
                }
                onClick={() => void handleSave(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#090D1A] dark:text-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                {savedMeetingId ? 'Update Saved Meeting' : 'Save Meeting'}
              </button>
              <button
                type="button"
                disabled={
                  saving ||
                  cloudSaveState === 'saving' ||
                  isDemoPreviewOnRealAccount ||
                  (isDemoMode && !analysisApproved)
                }
                onClick={() => void handleSave(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {savedMeetingId ? 'Update & Sync Tasks' : 'Create Linked Tasks'}
              </button>
            </div>
          </div>

          {/* Automatic Cloud Save Status Banner */}
          {!isDemoMode && analyzedWithMode === 'live' && cloudSaveState !== 'idle' && (
            <div
              role={cloudSaveState === 'error' ? 'alert' : 'status'}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
                cloudSaveState === 'saving'
                  ? 'border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-200'
                  : cloudSaveState === 'saved'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
                  : 'border-red-300 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {cloudSaveState === 'saving' && (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                )}
                {cloudSaveState === 'saved' && (
                  <CloudCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                )}
                {cloudSaveState === 'error' && (
                  <CloudOff className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold">
                    {cloudSaveState === 'saving'
                      ? 'Saving meeting...'
                      : cloudSaveState === 'saved'
                      ? 'Meeting automatically saved to cloud'
                      : 'Cloud save failed — your analysis is preserved'}
                  </p>
                  {cloudSaveState === 'saved' && savedMeetingId && (
                    <p className="mt-0.5 font-mono text-[11px] opacity-80 truncate">
                      ID: {savedMeetingId}
                    </p>
                  )}
                  {cloudSaveState === 'error' && cloudSaveError && (
                    <p className="mt-0.5 opacity-90">{cloudSaveError}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {cloudSaveState === 'saved' && savedMeetingId && (
                  <button
                    type="button"
                    onClick={() => openMeetingInHistory(savedMeetingId)}
                    className="font-semibold underline hover:no-underline whitespace-nowrap"
                  >
                    Open in Meeting History
                  </button>
                )}
                {cloudSaveState === 'error' && (
                  <button
                    type="button"
                    onClick={() => void handleRetryCloudSave()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-red-400 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-[#11182C] dark:text-red-300 dark:hover:bg-red-950/60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry Save
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Meeting Intelligence Score (AI-estimated rubric) */}
          <MeetingScoreCard score={intelligenceScore} isDemo={analyzedWithMode === 'demo'} />

          {isDemoPreviewOnRealAccount ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <span>
                Demo sample previews are isolated from your live Firestore database and are not saved to the cloud. Switch to Live AI Mode to analyze and automatically save real meetings.
              </span>
              <button
                type="button"
                onClick={() => handleModeChange('live')}
                className="font-semibold underline hover:no-underline shrink-0"
              >
                Switch to Live AI Mode
              </button>
            </div>
          ) : isDemoMode ? (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#090D1A]">
              <input
                type="checkbox"
                checked={analysisApproved}
                onChange={(e) => setAnalysisApproved(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-cyan-600"
              />
              <div className="flex items-start gap-2 text-xs">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Approve Analysis for Workspace Storage
                  </span>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                    Confirm that you have reviewed these results before saving to your isolated Demo Sandbox (not saved to Cloud Firestore).
                  </p>
                </div>
              </div>
            </label>
          ) : null}

          {/* Full-Width Executive Summary Section */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Executive Summary
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {title.trim() || 'Untitled Meeting'} · {date.trim() || 'Not Specified'} · {department.trim() || 'General'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingSummary((prev) => !prev)}
                className="text-xs font-semibold text-violet-600 hover:text-violet-500 dark:text-violet-400 whitespace-nowrap shrink-0"
              >
                {editingSummary ? 'Done Editing' : 'Edit Summary'}
              </button>
            </div>

            {editingSummary ? (
              <div className="mt-2">
                <textarea
                  rows={7}
                  maxLength={4000}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-base sm:text-sm leading-relaxed text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                />
                <p className="mt-1 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {summary.length.toLocaleString()} / 4,000 characters
                </p>
              </div>
            ) : (
              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#090D1A]">
                {!summary.trim() ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Not Specified</p>
                ) : (
                  <div className="space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {summary
                      .split(/\n{2,}/)
                      .map((block) => block.trim())
                      .filter(Boolean)
                      .map((block, idx) => {
                        const colonLineMatch = block.match(/^([A-Za-z0-9 &/-]{3,45}:)\s*([\s\S]*)$/);
                        if (colonLineMatch) {
                          return (
                            <div key={idx}>
                              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {colonLineMatch[1].replace(/:$/, '')}
                              </p>
                              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                {colonLineMatch[2].trim()}
                              </p>
                            </div>
                          );
                        }
                        return (
                          <p key={idx} className="whitespace-pre-line">
                            {block}
                          </p>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Participants & Discussion Topics */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Meeting Participants (comma separated)
              </label>
              <input
                type="text"
                value={participantsText}
                onChange={(e) => setParticipantsText(e.target.value)}
                placeholder="Not Specified"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Discussion Topics
                </span>
                <button
                  type="button"
                  onClick={() => setTopics((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="mt-1.5 space-y-2">
                {topics.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Not Specified</p>
                ) : (
                  topics.map((topic, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={topic}
                        onChange={(e) =>
                          setTopics((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        className="flex-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setTopics((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-red-500"
                        aria-label="Remove discussion topic"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Decisions & Follow-Up Actions */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Key Decisions
                </span>
                <button
                  type="button"
                  onClick={() => setDecisions((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {decisions.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Not Specified</p>
                ) : (
                  decisions.map((dec, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={dec}
                        onChange={(e) =>
                          setDecisions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        className="flex-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setDecisions((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-red-500"
                        aria-label="Remove decision"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Suggested Follow-Up Actions
                </span>
                <button
                  type="button"
                  onClick={() => setFollowUpActions((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {followUpActions.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Not Specified</p>
                ) : (
                  followUpActions.map((act, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={act}
                        onChange={(e) =>
                          setFollowUpActions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        className="flex-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setFollowUpActions((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-red-500"
                        aria-label="Remove follow-up action"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Action Items & Task Conversion Table */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Action Items &amp; Task Conversion
                </h4>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {actionItems.filter((a) => a.approved).length} of {actionItems.length} selected for task conversion
                </p>
              </div>
              <div className="flex items-center gap-2">
                {actionItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const allSelected = actionItems.every((a) => a.approved);
                      setActionItems((prev) => prev.map((a) => ({ ...a, approved: !allSelected })));
                    }}
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {actionItems.every((a) => a.approved) ? 'Deselect All' : 'Select All'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={addActionItem}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Action Item
                </button>
              </div>
            </div>

            {actionItems.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No action items extracted from the transcript (Not Specified).
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-[#090D1A] dark:text-slate-300">
                    <tr>
                      <th className="w-16 px-3 py-2.5 font-semibold">
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={actionItems.every((a) => a.approved)}
                            onChange={(e) =>
                              setActionItems((prev) =>
                                prev.map((a) => ({ ...a, approved: e.target.checked }))
                              )
                            }
                            aria-label="Toggle all action items for task conversion"
                            className="h-4 w-4 accent-violet-600"
                          />
                          <span>Convert</span>
                        </label>
                      </th>
                      <th className="px-3 py-2.5 font-semibold">Task Title</th>
                      <th className="w-40 px-3 py-2.5 font-semibold">Owner</th>
                      <th className="w-36 px-3 py-2.5 font-semibold">Deadline</th>
                      <th className="w-28 px-3 py-2.5 font-semibold">Priority</th>
                      <th className="w-32 px-3 py-2.5 font-semibold">Conversion Status</th>
                      <th className="w-16 px-3 py-2.5 text-right font-semibold">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-[#11182C]">
                    {actionItems.map((item, idx) => {
                      const savedMeetingRecord = savedMeetingId
                        ? workspace?.meetings.find((m) => m.id === savedMeetingId)
                        : undefined;
                      const syncedTaskId =
                        item.convertedTaskId ||
                        savedMeetingRecord?.actionItems.find((a) => a.id === item.id)?.convertedTaskId;

                      return (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                        >
                          <td className="px-3 py-2.5 align-middle">
                            <input
                              type="checkbox"
                              checked={item.approved}
                              onChange={(e) =>
                                setActionItems((prev) =>
                                  prev.map((a, i) => (i === idx ? { ...a, approved: e.target.checked } : a))
                                )
                              }
                              aria-label={`Approve action item ${item.title || idx + 1}`}
                              className="h-4 w-4 accent-violet-600"
                            />
                          </td>
                          <td className="px-3 py-2.5 align-middle">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                setActionItems((prev) =>
                                  prev.map((a, i) => (i === idx ? { ...a, title: e.target.value } : a))
                                )
                              }
                              placeholder="Action item title"
                              className="w-full min-w-[230px] rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                            />
                            {item.priorityReason && (
                              <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                                {item.priorityReason}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5 align-middle">
                            <input
                              type="text"
                              value={item.owner}
                              onChange={(e) =>
                                setActionItems((prev) =>
                                  prev.map((a, i) => (i === idx ? { ...a, owner: e.target.value } : a))
                                )
                              }
                              placeholder="Not Specified"
                              className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                            />
                          </td>
                          <td className="px-3 py-2.5 align-middle">
                            <input
                              type="text"
                              value={item.deadline}
                              onChange={(e) =>
                                setActionItems((prev) =>
                                  prev.map((a, i) => (i === idx ? { ...a, deadline: e.target.value } : a))
                                )
                              }
                              placeholder="Not Specified"
                              className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                            />
                          </td>
                          <td className="px-3 py-2.5 align-middle">
                            <select
                              value={item.priority}
                              onChange={(e) =>
                                setActionItems((prev) =>
                                  prev.map((a, i) =>
                                    i === idx ? { ...a, priority: e.target.value as TaskPriority } : a
                                  )
                                )
                              }
                              aria-label={`Priority for ${item.title || 'action item'}`}
                              className="w-full rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs text-slate-900 focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                            >
                              <option value="low">Low priority</option>
                              <option value="medium">Medium priority</option>
                              <option value="high">High priority</option>
                              <option value="urgent">Critical</option>
                            </select>
                          </td>
                          <td className="px-3 py-2.5 align-middle whitespace-nowrap">
                            {syncedTaskId ? (
                              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                Synced to Tasks
                              </span>
                            ) : item.approved ? (
                              <span className="font-medium text-cyan-700 dark:text-cyan-400">
                                Ready to Convert
                              </span>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400">
                                Excluded
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right align-middle">
                            <button
                              type="button"
                              onClick={() => setActionItems((prev) => prev.filter((_, i) => i !== idx))}
                              className="inline-flex p-1.5 text-slate-400 hover:text-red-500"
                              aria-label="Delete action item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Unresolved Questions & Risks */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Unresolved Questions
                </span>
                <button
                  type="button"
                  onClick={() => setUnresolvedQuestions((prev) => [...prev, ''])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {unresolvedQuestions.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Not Specified</p>
                ) : (
                  unresolvedQuestions.map((q, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={q}
                        onChange={(e) =>
                          setUnresolvedQuestions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        className="flex-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#090D1A] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setUnresolvedQuestions((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-red-500"
                        aria-label="Remove question"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  AI Risk Detector &amp; Evidence
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRisks((prev) => [
                      ...prev,
                      {
                        description: '',
                        severity: 'medium',
                        category: 'other',
                        source: 'explicit',
                        evidence: '',
                        recommendedAction: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 dark:text-violet-400"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
              <div className="mt-2 space-y-3">
                {risks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Not Specified</p>
                ) : (
                  risks.map((risk, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 dark:border-slate-800 dark:bg-[#090D1A]"
                    >
                      {risk.description.trim() && (
                        <RiskCard risk={risk} />
                      )}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <select
                          value={risk.severity}
                          onChange={(e) =>
                            setRisks((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, severity: e.target.value as 'low' | 'medium' | 'high' } : r
                              )
                            )
                          }
                          aria-label={`Risk ${idx + 1} severity`}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
                        >
                          <option value="low">Low severity</option>
                          <option value="medium">Medium severity</option>
                          <option value="high">High severity</option>
                        </select>
                        <select
                          value={risk.category ?? 'other'}
                          onChange={(e) =>
                            setRisks((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, category: e.target.value as RiskCategory } : r
                              )
                            )
                          }
                          aria-label={`Risk ${idx + 1} category`}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
                        >
                          {(Object.keys(RISK_CATEGORY_LABELS) as RiskCategory[]).map((cat) => (
                            <option key={cat} value={cat}>
                              {RISK_CATEGORY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                        <select
                          value={risk.source ?? 'explicit'}
                          onChange={(e) =>
                            setRisks((prev) =>
                              prev.map((r, i) =>
                                i === idx ? { ...r, source: e.target.value as RiskSource } : r
                              )
                            )
                          }
                          aria-label={`Risk ${idx + 1} source`}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
                        >
                          <option value="explicit">Explicitly stated</option>
                          <option value="inferred">AI-inferred</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={risk.description}
                          onChange={(e) =>
                            setRisks((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, description: e.target.value } : r))
                            )
                          }
                          placeholder="Describe the risk..."
                          className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setRisks((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-slate-400 hover:text-red-500"
                          aria-label="Remove risk"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={risk.evidence ?? ''}
                        onChange={(e) =>
                          setRisks((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, evidence: e.target.value } : r))
                          )
                        }
                        placeholder="Supporting transcript evidence quote (optional)..."
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
                      />
                      <input
                        type="text"
                        value={risk.recommendedAction ?? ''}
                        onChange={(e) =>
                          setRisks((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, recommendedAction: e.target.value } : r))
                          )
                        }
                        placeholder="Recommended mitigation action (optional)..."
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-[#11182C] dark:text-white"
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
