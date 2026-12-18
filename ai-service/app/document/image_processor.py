import easyocr
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

reader = easyocr.Reader(["en"], gpu=False)


def extract_text_from_image(file_path):
    image = Image.open(file_path).convert("RGB")

    image = image.convert("L")
    image = ImageEnhance.Contrast(image).enhance(1.8)
    image = image.resize((image.width * 2, image.height * 2))
    image = image.filter(ImageFilter.SHARPEN)

    results = reader.readtext(np.array(image), detail=1)

    detected_words = []

    for box, text, confidence in results:
        if confidence < 0.25:
            continue

        center_y = sum(point[1] for point in box) / len(box)
        center_x = sum(point[0] for point in box) / len(box)

        detected_words.append({
            "text": text,
            "x": center_x,
            "y": center_y,
            "confidence": confidence
        })

    detected_words.sort(
        key=lambda item: (item["y"], item["x"])
    )

    return "\n".join(item["text"] for item in detected_words)