"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  getQuizQuestions,
  logProctorEvent,
  saveProgress,
  startQuiz,
  submitQuiz,
} from "@/app/quiz/actions";

type Q = {
  id: string;
  prompt: string;
  options: string[];
  marks: number;
};

type Answers = Record<string, number>;

type ActiveAttempt = {
  id: string;
  answers: Answers;
  deadlineAt: string;
};

type ProctorType =
  | "tab_hidden"
  | "window_blur"
  | "fullscreen_exit"
  | "copy_blocked"
  | "paste_blocked"
  | "cut_blocked"
  | "context_menu_blocked"
  | "shortcut_blocked"
  | "network_offline"
  | "network_online"
  | "webcam_face_missing"
  | "webcam_multiple_faces"
  | "webcam_camera_interrupted"
  | "webcam_camera_started"
  | "webcam_phone_detected";

export default function QuizClient({
  slug,
  eventName,
  questions,
  initial,
  attempt,
}: {
  slug: string;
  eventName: string;
  questions: Q[];
  initial: Answers;
  attempt: {
    id: string;
    answers: Answers;
    deadlineAt: string | null;
    status: string;
  } | null;
}) {
  const router = useRouter();

  const [active, setActive] = useState<ActiveAttempt | null>(
    attempt?.status === "in_progress" && attempt.deadlineAt
      ? {
          id: attempt.id,
          answers: attempt.answers || {},
          deadlineAt: attempt.deadlineAt,
        }
      : null
  );

  const [examQuestions, setExamQuestions] = useState<Q[]>(questions);
  const [loadingQuestions, setLoadingQuestions] = useState(Boolean(active));
  const [answers, setAnswers] = useState<Answers>(
    active?.answers || initial || {}
  );
  const [idx, setIdx] = useState(0);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [fullscreenWarning, setFullscreenWarning] = useState(false);
  const [violationCount, setViolationCount] = useState(0);

  const [remaining, setRemaining] = useState<number | null>(
    active
      ? Math.max(
          0,
          Math.ceil(
            (new Date(active.deadlineAt).getTime() - Date.now()) / 1000
          )
        )
      : null
  );

  const [starting, setStarting] = useState(false);

  const [cameraState, setCameraState] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");

  const [cameraMessage, setCameraMessage] = useState(
    "Camera has not been enabled."
  );

  const [faceCount, setFaceCount] = useState(0);
  const [phoneVisible, setPhoneVisible] = useState(false);
  const [phoneDetectorAvailable, setPhoneDetectorAvailable] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const detectorRef = useRef<any>(null);
  const objectDetectorRef = useRef<any>(null);

  const phoneCandidateSince = useRef<number | null>(null);
  const phoneLastReported = useRef(0);

  const faceMissingSince = useRef<number | null>(null);
  const multipleFacesSince = useRef<number | null>(null);

  const webcamFlagged = useRef({
    missing: false,
    multiple: false,
    interrupted: false,
  });

  const submitting = useRef(false);
  const lastEventAt = useRef<Record<string, number>>({});
  const pendingOfflineEvent = useRef(false);

  const q = examQuestions[idx];
  const answered = Object.keys(answers).length;

  const recordEvent = useCallback(
    (type: ProctorType) => {
      if (!active) return;

      const now = Date.now();

      if (now - (lastEventAt.current[type] || 0) < 1500) return;

      lastEventAt.current[type] = now;

      if (!["network_offline", "network_online"].includes(type)) {
        setViolationCount((v) => v + 1);
      }

      void logProctorEvent(slug, active.id, type);
    },
    [active, slug]
  );

  const formatTime = useMemo(() => {
    if (remaining === null) return "--:--";

    const h = Math.floor(remaining / 3600);
    const m = Math.floor((remaining % 3600) / 60);
    const s = remaining % 60;

    return h
      ? `${String(h).padStart(2, "0")}:${String(m).padStart(
          2,
          "0"
        )}:${String(s).padStart(2, "0")}`
      : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [remaining]);

  const doSubmit = useCallback(
    async (automatic = false) => {
      if (!active || submitting.current) return;

      submitting.current = true;

      setMessage(
        automatic
          ? "Time is up. Submitting your saved answers…"
          : "Submitting your examination…"
      );

      const result = await submitQuiz(
        slug,
        active.id,
        answers,
        automatic
      );

      if (result.ok) {
        try {
          sessionStorage.removeItem(`eweekend-exam-${slug}`);
        } catch {}

        router.replace(`/quiz/${slug}?done=1`);
        router.refresh();
      } else {
        submitting.current = false;
        setMessage(result.error || "Submission failed. Please try again.");
      }
    },
    [active, answers, router, slug]
  );

  // Enable webcam and initialise the MediaPipe models.
  async function enableCamera() {
    if (cameraState === "loading" || cameraState === "ready") return;

    setCameraState("loading");
    setCameraMessage(
      "Requesting camera permission and loading on-device face detection…"
    );

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera access requires HTTPS or localhost and a supported browser."
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;

      const video = videoRef.current;

      if (!video) {
        throw new Error(
          "Camera preview is not available. Please reload the page."
        );
      }

      video.srcObject = stream;
      await video.play();

      detectorRef.current?.close?.();
      detectorRef.current = null;

      const vision = await import("@mediapipe/tasks-vision");

      const fileset = await vision.FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.34/wasm"
      );

      detectorRef.current = await vision.FaceDetector.createFromOptions(
        fileset,
        {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
            delegate: "CPU",
          },
          runningMode: "VIDEO",
          minDetectionConfidence: 0.65,
        }
      );

      // COCO-trained EfficientDet Lite0 detects visible objects such as mobile phones.
      // All inference runs locally; only the resulting event type is sent to the server.
      try {
        objectDetectorRef.current =
          await vision.ObjectDetector.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float32/1/efficientdet_lite0.tflite",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            scoreThreshold: 0.55,
            maxResults: 8,
          });

        setPhoneDetectorAvailable(true);

        setCameraMessage(
          "Camera is active. Face and visible-phone checks run locally in this browser."
        );
      } catch {
        objectDetectorRef.current?.close?.();
        objectDetectorRef.current = null;

        setPhoneDetectorAvailable(false);

        setCameraMessage(
          "Face checks are active, but the phone-detection model could not load. Check your internet connection and reload to retry."
        );
      }

      setCameraState("ready");
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;

      detectorRef.current?.close?.();
      detectorRef.current = null;

      objectDetectorRef.current?.close?.();
      objectDetectorRef.current = null;

      setPhoneDetectorAvailable(false);
      setCameraState("error");

      setCameraMessage(
        error instanceof Error
          ? error.message
          : "Could not start webcam monitoring."
      );
    }
  }

  async function beginExam() {
    if (starting) return;

    if (
      cameraState !== "ready" ||
      faceCount !== 1 ||
      !streamRef.current?.active
    ) {
      setMessage(
        "Enable your webcam and make sure exactly one face is visible before starting."
      );
      return;
    }

    setStarting(true);
    setMessage("");

    // Fullscreen must be requested directly from this user gesture.
    const fullscreenPromise = document.documentElement
      .requestFullscreen?.()
      .catch(() => undefined);

    const result = await startQuiz(slug);

    await fullscreenPromise;

    setStarting(false);

    if (!result.ok) {
      setMessage(result.error);

      if (
        result.error.toLowerCase().includes("expired") ||
        result.error.toLowerCase().includes("already submitted")
      ) {
        router.refresh();
      }

      return;
    }

    const next = {
      id: result.attemptId,
      answers: result.answers || {},
      deadlineAt: result.deadlineAt,
    };

    setActive(next);

    void logProctorEvent(slug, next.id, "webcam_camera_started");

    setAnswers(next.answers);

    setRemaining(
      Math.max(
        0,
        Math.ceil(
          (new Date(next.deadlineAt).getTime() - Date.now()) / 1000
        )
      )
    );

    setLoadingQuestions(true);
    setFullscreenWarning(!document.fullscreenElement);

    try {
      sessionStorage.setItem(
        `eweekend-exam-${slug}`,
        JSON.stringify(next.answers)
      );
    } catch {}
  }

  function pick(optionIndex: number) {
    if (!q || !active || submitting.current) return;

    const next = {
      ...answers,
      [q.id]: optionIndex,
    };

    setAnswers(next);

    try {
      sessionStorage.setItem(
        `eweekend-exam-${slug}`,
        JSON.stringify(next)
      );
    } catch {}

    startTransition(() => {
      void saveProgress(slug, active.id, next).then((result) => {
        if (!result.ok) {
          setMessage(result.error || "Answer could not be saved yet.");
        }
      });
    });
  }

  // Load the server-owned exam question snapshot.
  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    setLoadingQuestions(true);

    void getQuizQuestions(slug, active.id).then((result) => {
      if (cancelled) return;

      if (result.ok) {
        setExamQuestions(result.questions);
      } else {
        setMessage(result.error);
      }

      setLoadingQuestions(false);
    });

    return () => {
      cancelled = true;
    };
  }, [active?.id, slug]);

  // Exam countdown.
  useEffect(() => {
    if (!active) return;

    const tick = () => {
      const seconds = Math.max(
        0,
        Math.ceil(
          (new Date(active.deadlineAt).getTime() - Date.now()) / 1000
        )
      );

      setRemaining(seconds);

      if (seconds <= 0) {
        void doSubmit(true);
      }
    };

    tick();

    const timer = window.setInterval(tick, 1000);

    return () => window.clearInterval(timer);
  }, [active, doSubmit]);

  // Browser activity monitoring.
  useEffect(() => {
    if (!active) return;

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        recordEvent("tab_hidden");
      }
    };

    const onBlur = () => recordEvent("window_blur");

    const onFullscreen = () => {
      if (!document.fullscreenElement) {
        setFullscreenWarning(true);
        recordEvent("fullscreen_exit");
      } else {
        setFullscreenWarning(false);
      }
    };

    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      recordEvent("context_menu_blocked");
    };

    const blockClipboard = (
      e: ClipboardEvent,
      type: ProctorType
    ) => {
      e.preventDefault();
      recordEvent(type);
    };

    const onCopy = (e: ClipboardEvent) =>
      blockClipboard(e, "copy_blocked");

    const onPaste = (e: ClipboardEvent) =>
      blockClipboard(e, "paste_blocked");

    const onCut = (e: ClipboardEvent) =>
      blockClipboard(e, "cut_blocked");

    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      const blocked =
        (mod && ["c", "v", "x", "p", "s", "u"].includes(key)) ||
        (mod && e.shiftKey && ["i", "j", "c"].includes(key)) ||
        key === "f12" ||
        (e.altKey && key === "arrowleft");

      if (blocked) {
        e.preventDefault();
        e.stopPropagation();
        recordEvent("shortcut_blocked");
      }
    };

    const onOffline = () => {
      pendingOfflineEvent.current = true;
    };

    const onOnline = () => {
      if (pendingOfflineEvent.current) {
        pendingOfflineEvent.current = false;

        void logProctorEvent(
          slug,
          active.id,
          "network_offline"
        );
      }

      recordEvent("network_online");

      void saveProgress(slug, active.id, answers).then((result) => {
        if (!result.ok) {
          setMessage(
            result.error ||
              "Reconnected, but answers could not be synchronised yet."
          );
        }
      });
    };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("contextmenu", onContext);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    document.addEventListener("cut", onCut);

    window.addEventListener("blur", onBlur);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("cut", onCut);

      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, [active, answers, recordEvent, slug]);

  // Reattach the camera preview when the exam begins.
  useEffect(() => {
    if (active && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;

      void videoRef.current.play().catch(() => {
        setCameraMessage(
          "Camera preview paused. Check browser camera permissions."
        );
      });
    }
  }, [active]);

  // Detect camera interruption.
  useEffect(() => {
    const stream = streamRef.current;

    if (!stream) return;

    const track = stream.getVideoTracks()[0];

    if (!track) return;

    const onEnded = () => {
      setCameraState("error");

      setCameraMessage(
        "Camera stream stopped. Re-enable the webcam if your examination is still active."
      );

      if (active && !webcamFlagged.current.interrupted) {
        webcamFlagged.current.interrupted = true;
        recordEvent("webcam_camera_interrupted");
      }
    };

    track.addEventListener("ended", onEnded);

    return () => track.removeEventListener("ended", onEnded);
  }, [active, cameraState, recordEvent]);

  // Face and phone detection.
  useEffect(() => {
    if (
      cameraState !== "ready" ||
      !detectorRef.current ||
      !videoRef.current
    ) {
      return;
    }

    let stopped = false;

    const inspectFrame = () => {
      const video = videoRef.current;

      if (
        stopped ||
        !video ||
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
        !detectorRef.current
      ) {
        return;
      }

      try {
        const frameTime = performance.now();

        // Keep local references and check them before detection.
        const faceDetector = detectorRef.current;
        const phoneDetector = objectDetectorRef.current;

        if (!faceDetector) return;

        const faceResult = faceDetector.detectForVideo(
          video,
          frameTime
        );

        const detections = faceResult.detections ?? [];

        const count = detections.length;

        setFaceCount(count);

        const now = Date.now();

        if (count === 0) {
          faceMissingSince.current ??= now;

          if (
            now - faceMissingSince.current >= 8000 &&
            !webcamFlagged.current.missing
          ) {
            webcamFlagged.current.missing = true;
            recordEvent("webcam_face_missing");
          }
        } else {
          faceMissingSince.current = null;
          webcamFlagged.current.missing = false;
        }

        if (count > 1) {
          multipleFacesSince.current ??= now;

          if (
            now - multipleFacesSince.current >= 3000 &&
            !webcamFlagged.current.multiple
          ) {
            webcamFlagged.current.multiple = true;
            recordEvent("webcam_multiple_faces");
          }
        } else {
          multipleFacesSince.current = null;
          webcamFlagged.current.multiple = false;
        }

        // Require repeated detections over several seconds to reduce false positives.
        if (phoneDetector) {
          const objectResult = phoneDetector.detectForVideo(
            video,
            frameTime
          );

          const objects = objectResult.detections ?? [];

          const phoneFound = objects.some((item: any) =>
            (item.categories || []).some((category: any) =>
              String(
                category.categoryName ||
                  category.displayName ||
                  ""
              )
                .toLowerCase() === "cell phone" &&
              category.score >= 0.55
            )
          );

          setPhoneVisible(phoneFound);

          if (phoneFound && active) {
            phoneCandidateSince.current ??= now;

            if (
              now - phoneCandidateSince.current >= 3500 &&
              now - phoneLastReported.current >= 60_000
            ) {
              phoneLastReported.current = now;
              recordEvent("webcam_phone_detected");
            }
          } else {
            phoneCandidateSince.current = null;
          }
        }
      } catch {
        // A dropped/invalid frame is ignored; the media track's ended event handles camera loss.
      }
    };

    const timer = window.setInterval(inspectFrame, 1500);

    inspectFrame();

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [active, cameraState, recordEvent]);

  // Release camera and model resources when the component unmounts.
  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      detectorRef.current?.close?.();
      objectDetectorRef.current?.close?.();
    },
    []
  );

  // Restore answers from the same browser tab.
  useEffect(() => {
    if (!active) return;

    try {
      const cached = sessionStorage.getItem(
        `eweekend-exam-${slug}`
      );

      if (cached) {
        const parsed = JSON.parse(cached) as Answers;
        const merged = { ...active.answers, ...parsed };

        setAnswers(merged);

        if (navigator.onLine) {
          void saveProgress(slug, active.id, merged);
        }
      }
    } catch {}

    // Restore a same-tab cache only when an existing attempt is resumed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  // Warn before leaving an active exam.
  useEffect(() => {
    if (!active) return;

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", onBeforeUnload);

    return () =>
      window.removeEventListener("beforeunload", onBeforeUnload);
  }, [active]);

  // Initial instructions and webcam check.
  if (!active) {
    return (
      <section className="qcard">
        <p className="chip leader">
          Individual preliminary examination
        </p>

        <h2>{eventName} · Exam instructions</h2>

        <ul
          className="muted"
          style={{ lineHeight: 1.9, paddingLeft: 22 }}
        >
          <li>
            This is your own individual attempt, even though eligibility
            comes from your team registration.
          </li>
          <li>
            The timer starts when you press the start button below and
            cannot be paused.
          </li>
          <li>
            Your answers are saved automatically to the server as you
            work.
          </li>
          <li>
            Tab changes, fullscreen exits and restricted actions are
            recorded.
          </li>
          <li>
            Webcam face detection runs locally in this browser. No video,
            image, or audio is recorded or uploaded.
          </li>
          <li>
            Visible mobile-phone detection also runs locally. A phone
            alert requires repeated detections and can be wrong.
          </li>
          <li>
            Face absence, multiple-face and phone alerts are review
            signals, not proof of misconduct. Camera permission is
            required to begin.
          </li>
        </ul>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)",
            gap: 16,
            alignItems: "center",
            margin: "18px 0",
          }}
        >
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            aria-label="Live webcam preview"
            style={{
              width: "100%",
              maxHeight: 220,
              aspectRatio: "4 / 3",
              objectFit: "cover",
              background: "#171717",
              borderRadius: 12,
            }}
          />

          <div>
            <p className="chip">Webcam check</p>

            <p className="muted" role="status">
              {cameraMessage}
            </p>

            <p
              className="muted"
              style={{ fontSize: ".85rem" }}
            >
              Detected faces: {faceCount} ·{" "}
              {!phoneDetectorAvailable
                ? "Phone detection unavailable"
                : phoneVisible
                  ? "Possible phone visible"
                  : "No phone detected"}
            </p>

            <button
              type="button"
              className="seal seal-ghost seal-small"
              onClick={enableCamera}
              disabled={
                cameraState === "loading" ||
                cameraState === "ready"
              }
            >
              <span className="seal-fill" />
              <span className="seal-label">
                {cameraState === "loading"
                  ? "Starting camera…"
                  : cameraState === "ready"
                    ? "Camera enabled"
                    : cameraState === "error"
                      ? "Try camera again"
                      : "Enable webcam"}
              </span>
            </button>
          </div>
        </div>

        {message ? (
          <p className="auth-msg" role="alert">
            {message}
          </p>
        ) : null}

        <button
          type="button"
          className="seal"
          onClick={beginExam}
          disabled={
            starting ||
            cameraState !== "ready" ||
            faceCount !== 1
          }
        >
          <span className="seal-fill" />
          <span className="seal-label">
            {starting
              ? "Starting examination…"
              : "I understand — start examination"}
          </span>
        </button>
      </section>
    );
  }

  if (!q) {
    return (
      <section className="qcard">
        <p>
          {loadingQuestions
            ? "Loading your examination questions…"
            : message ||
              "No active questions are available. Contact the organisers."}
        </p>
      </section>
    );
  }

  const opts = Array.isArray(q.options) ? q.options : [];

  return (
    <form
      className="exam-form"
      onSubmit={(e) => {
        e.preventDefault();

        if (
          confirm(
            `Submit your examination? You answered ${answered} of ${examQuestions.length} questions.`
          )
        ) {
          void doSubmit(false);
        }
      }}
    >
      <section className="qcard">
        <div
          className="btn-row"
          style={{
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span className="chip">
            Question {idx + 1} / {examQuestions.length}
          </span>

          <span className="chip">
            {answered} answered · {q.marks} mark
            {q.marks === 1 ? "" : "s"}
          </span>

          <strong
            aria-live="off"
            style={{
              fontVariantNumeric: "tabular-nums",
              fontSize: "1.15rem",
            }}
          >
            ⏱ {formatTime}
          </strong>
        </div>

        {fullscreenWarning ? (
          <div className="auth-msg" role="alert">
            <p>
              Fullscreen was exited. This event has been recorded.
              Return to fullscreen to continue.
            </p>

            <button
              type="button"
              className="text-button"
              onClick={() => {
                void document.documentElement
                  .requestFullscreen?.()
                  .then(() => setFullscreenWarning(false))
                  .catch(() =>
                    setMessage(
                      "Your browser could not enter fullscreen. Please use a supported browser."
                    )
                  );
              }}
            >
              Re-enter fullscreen
            </button>
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            gap: 12,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <p
            className="muted"
            style={{ fontSize: ".85rem", margin: 0 }}
          >
            Browser + webcam monitoring active · {violationCount}{" "}
            recorded event{violationCount === 1 ? "" : "s"}
          </p>

          <span className="chip">
            {cameraState === "ready"
              ? `Camera on · ${faceCount} face${
                  faceCount === 1 ? "" : "s"
                }${phoneVisible ? " · possible phone" : ""}`
              : "Camera unavailable"}
          </span>

          {cameraState !== "ready" ? (
            <button
              type="button"
              className="text-button"
              onClick={enableCamera}
              disabled={cameraState === "loading"}
            >
              {cameraState === "loading"
                ? "Starting camera…"
                : "Enable / reconnect camera"}
            </button>
          ) : null}

          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            aria-label="Live webcam preview"
            style={{
              width: 112,
              height: 84,
              objectFit: "cover",
              background: "#171717",
              borderRadius: 8,
            }}
          />
        </div>

        <h2 style={{ fontSize: "1.4rem" }}>{q.prompt}</h2>

        <div style={{ display: "grid", gap: 10 }}>
          {opts.map((op, i) => (
            <label
              key={i}
              className={`qopt${answers[q.id] === i ? " sel" : ""}`}
            >
              <input
                type="radio"
                name={q.id}
                checked={answers[q.id] === i}
                onChange={() => pick(i)}
              />

              <span>{op}</span>
            </label>
          ))}
        </div>

        <div
          className="btn-row"
          style={{ justifyContent: "space-between" }}
        >
          <button
            type="button"
            className="seal seal-ghost seal-small"
            disabled={idx === 0}
            onClick={() => setIdx(idx - 1)}
          >
            <span className="seal-fill" />
            <span className="seal-label">Previous</span>
          </button>

          {idx < examQuestions.length - 1 ? (
            <button
              type="button"
              className="seal seal-small"
              onClick={() => setIdx(idx + 1)}
            >
              <span className="seal-fill" />
              <span className="seal-label">Next</span>
            </button>
          ) : (
            <button
              type="submit"
              className="seal"
              disabled={pending || submitting.current}
            >
              <span className="seal-fill" />
              <span className="seal-label">
                {pending ? "Saving…" : "Submit examination"}
              </span>
            </button>
          )}
        </div>

        <div
          className="dashes"
          style={{ flexWrap: "wrap" }}
        >
          {examQuestions.map((qq, i) => (
            <button
              type="button"
              key={qq.id}
              aria-label={`Question ${i + 1}`}
              aria-current={i === idx}
              onClick={() => setIdx(i)}
              style={{
                background:
                  answers[qq.id] !== undefined
                    ? "var(--cream)"
                    : undefined,
              }}
            />
          ))}
        </div>

        {message ? (
          <p className="muted" role="status">
            {message}
          </p>
        ) : null}

        <p className="muted">
          Answers save automatically. The server controls the deadline
          and final score.
        </p>
      </section>
    </form>
  );
}