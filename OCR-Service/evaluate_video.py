"""
Runs plate recognition over a real video, the way the gate would see it, and writes:
  <out>/annotated.mp4   every frame with the plates found boxed and labelled
  <out>/detections.json one entry per sampled frame: {time, plates: [...]} (see plates.py)

Usage (inside the OCR container): python evaluate_video.py <video> <out-dir> [--fps 2] [--max-width 1280]
Scoring against hand-checked labels happens in scripts/ocr-eval.mjs.
"""
import argparse
import json
import os
import time

import cv2

from main import run_plate_detection

BOX_COLOUR = (56, 178, 255)  # PakLink amber, in BGR
TEXT_COLOUR = (26, 21, 18)


def draw(frame, plates):
    for plate in plates:
        x1, y1, x2, y2 = plate["box"]
        cv2.rectangle(frame, (x1, y1), (x2, y2), BOX_COLOUR, 3)
        label = f"{plate['text']}  {plate['confidence'] * 100:.0f}%"
        (width, height), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.8, 2)
        top = max(y1 - height - 14, 0)
        cv2.rectangle(frame, (x1, top), (x1 + width + 16, top + height + 14), BOX_COLOUR, -1)
        cv2.putText(frame, label, (x1 + 8, top + height + 6), cv2.FONT_HERSHEY_SIMPLEX, 0.8, TEXT_COLOUR, 2, cv2.LINE_AA)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("video")
    parser.add_argument("out")
    parser.add_argument("--fps", type=float, default=2.0, help="frames per second sent to OCR")
    parser.add_argument("--max-width", type=int, default=1280, help="frames are scaled down to this width")
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    capture = cv2.VideoCapture(args.video)
    if not capture.isOpened():
        raise SystemExit(f"Cannot open video: {args.video}")
    source_fps = capture.get(cv2.CAP_PROP_FPS) or 25.0
    every_nth = max(int(round(source_fps / args.fps)), 1)

    writer = None
    detections = []
    latest = []  # boxes stay on screen between OCR samples
    index = 0
    started = time.time()
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        if frame.shape[1] > args.max_width:
            scale = args.max_width / frame.shape[1]
            frame = cv2.resize(frame, (args.max_width, int(frame.shape[0] * scale)), interpolation=cv2.INTER_AREA)
        if writer is None:
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            writer = cv2.VideoWriter(os.path.join(args.out, "annotated.mp4"), fourcc, source_fps, (frame.shape[1], frame.shape[0]))

        if index % every_nth == 0:
            latest = run_plate_detection(frame)
            detections.append({"time": round(index / source_fps, 3), "plates": latest})
        draw(frame, latest)
        writer.write(frame)
        index += 1

    capture.release()
    if writer is not None:
        writer.release()

    with open(os.path.join(args.out, "detections.json"), "w", encoding="utf-8") as handle:
        json.dump(
            {"sourceFps": source_fps, "sampleFps": args.fps, "frames": index, "seconds": round(time.time() - started, 1), "samples": detections},
            handle,
            indent=2,
        )
    print(f"Processed {index} frames ({len(detections)} sampled) in {time.time() - started:.1f}s")


if __name__ == "__main__":
    main()
