
import easyocr

reader = easyocr.Reader(["en"], gpu=False)


def extract_text_from_image(file_path):
    results = reader.readtext(file_path, detail=1)

    detected_words = []

    for box, text, confidence in results:
        if confidence < 0.25:
            continue

        # Calculate the vertical and horizontal center.
        center_y = sum(point[1] for point in box) / len(box)
        center_x = sum(point[0] for point in box) / len(box)

        detected_words.append({
            "text": text,
            "x": center_x,
            "y": center_y,
            "confidence": confidence
        })

    # Sort approximately from top to bottom, then left to right.
    detected_words.sort(
        key=lambda item: (item["y"], item["x"])
    )

    return "\n".join(
        item["text"] for item in detected_words
    )
