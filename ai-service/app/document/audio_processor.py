import whisper

model = whisper.load_model("base")


def extract_text_from_audio(file_path):
    # Convert speech from an audio file into text
    result = model.transcribe(file_path)
    return result["text"]
