import os
import io
import numpy as np
from PIL import Image
from flask import Flask, request, jsonify, render_template
from tensorflow.keras.models import load_model
from tensorflow.keras.applications.vgg16 import preprocess_input

app = Flask(__name__)

# Load the trained model once at startup
MODEL_PATH = 'pneumonia_model.keras'
model = load_model(MODEL_PATH)

# Class order matches alphabetical folder names from flow_from_directory:
# {'NORMAL': 0, 'PNEUMONIA': 1}
CLASS_NAMES = ['Normal', 'Pneumonia']
IMAGE_SIZE = (224, 224)

DISEASE_DETAILS = {
    'Normal': {
        'status': 'No Pneumonia Detected',
        'severity': 'Low Risk',
        'summary': (
            'The chest X-ray appears clear with no strong indicators of pneumonia. '
            'The lung fields do not show significant opacity or consolidation.'
        ),
        'recommendations': [
            'Continue practicing good respiratory hygiene (regular handwashing, covering coughs).',
            'If you are experiencing symptoms like persistent cough, fever, or shortness of breath, consult a doctor regardless of this result.',
            'Stay up to date with recommended vaccinations (e.g., flu, pneumococcal) if advised by a physician.'
        ]
    },
    'Pneumonia': {
        'status': 'Signs of Pneumonia Detected',
        'severity': 'Consult a Physician Promptly',
        'summary': (
            'The model detected patterns (such as lung opacities or consolidation) '
            'that are commonly associated with pneumonia in chest X-rays.'
        ),
        'recommendations': [
            'Schedule an urgent evaluation with a qualified doctor or pulmonologist for clinical confirmation.',
            'A physician can determine whether the infection is bacterial, viral, or fungal and prescribe appropriate treatment.',
            'Seek immediate medical care if you experience difficulty breathing, chest pain, high fever, or confusion.'
        ]
    }
}


def prepare_image(image_bytes):
    """Resize image to 224x224 RGB and apply VGG16 preprocessing."""
    img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
    img = img.resize(IMAGE_SIZE)
    img_array = np.array(img, dtype=np.float32)
    img_array = np.expand_dims(img_array, axis=0)
    return preprocess_input(img_array)


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/predict', methods=['POST'])
def predict():
    if 'file' not in request.files:
        return jsonify({'error': 'No image file provided.'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected.'}), 400

    try:
        image_bytes = file.read()
        processed_img = prepare_image(image_bytes)

        preds = model.predict(processed_img, verbose=0)[0]
        normal_prob = float(preds[0]) * 100
        pneumonia_prob = float(preds[1]) * 100

        predicted_idx = int(np.argmax(preds))
        predicted_label = CLASS_NAMES[predicted_idx]
        confidence = float(preds[predicted_idx]) * 100

        return jsonify({
            'prediction': predicted_label,
            'confidence': round(confidence, 2),
            'probabilities': {
                'Normal': round(normal_prob, 2),
                'Pneumonia': round(pneumonia_prob, 2)
            },
            'details': DISEASE_DETAILS[predicted_label]
        })

    except Exception as e:
        return jsonify({'error': f'Failed to process image: {str(e)}'}), 500


if __name__ == '__main__':
    app.run(debug=True)