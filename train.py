import os
import matplotlib.pyplot as plt
from glob import glob
import tensorflow as tf
from tensorflow.keras.models import Model
from tensorflow.keras.layers import Flatten, Dense, Dropout
from tensorflow.keras.applications.vgg16 import VGG16, preprocess_input
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from tensorflow.keras.callbacks import ModelCheckpoint, EarlyStopping

# Configuration
IMAGE_SIZE = [224, 224]
TRAIN_DIR = 'chest_xray/train'
TEST_DIR = 'chest_xray/test'
MODEL_PATH = 'pneumonia_model.keras'
BATCH_SIZE = 16
EPOCHS = 10

# 1. Verify classes in the training directory
folders = sorted(glob(os.path.join(TRAIN_DIR, '*')))
num_classes = len(folders)
print(f"Found {num_classes} classes: {[os.path.basename(f) for f in folders]}")

# 2. Load pre-trained VGG16 base model (without top classification layers)
vgg = VGG16(input_shape=IMAGE_SIZE + [3], weights='imagenet', include_top=False)

# Freeze VGG16 layers so we only train our custom top layers
for layer in vgg.layers:
    layer.trainable = False

# 3. Build custom classification head
x = Flatten()(vgg.output)
x = Dense(128, activation='relu')(x)
x = Dropout(0.5)(x)  # Helps prevent overfitting
prediction = Dense(num_classes, activation='softmax')(x)

model = Model(inputs=vgg.input, outputs=prediction)
model.summary()

# 4. Compile the model
model.compile(
    loss='categorical_crossentropy',
    optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
    metrics=['accuracy']
)

# 5. Prepare data generators with consistent VGG16 preprocessing
train_datagen = ImageDataGenerator(
    preprocessing_function=preprocess_input,
    shear_range=0.2,
    zoom_range=0.2,
    horizontal_flip=True
)

test_datagen = ImageDataGenerator(
    preprocessing_function=preprocess_input
)

training_set = train_datagen.flow_from_directory(
    TRAIN_DIR,
    target_size=tuple(IMAGE_SIZE),
    batch_size=BATCH_SIZE,
    class_mode='categorical',
    shuffle=True
)

test_set = test_datagen.flow_from_directory(
    TEST_DIR,
    target_size=tuple(IMAGE_SIZE),
    batch_size=BATCH_SIZE,
    class_mode='categorical',
    shuffle=False
)

print("Class index mapping:", training_set.class_indices)

# 6. Callbacks: save only the best model & stop early if validation loss stops improving
callbacks = [
    ModelCheckpoint(
        MODEL_PATH,
        monitor='val_accuracy',
        save_best_only=True,
        verbose=1
    ),
    EarlyStopping(
        monitor='val_loss',
        patience=3,
        restore_best_weights=True,
        verbose=1
    )
]

# 7. Train the model
print("\nStarting training...")
history = model.fit(
    training_set,
    validation_data=test_set,
    epochs=EPOCHS,
    callbacks=callbacks
)

# 8. Plot and save training curves
plt.figure(figsize=(12, 4))

plt.subplot(1, 2, 1)
plt.plot(history.history['accuracy'], label='Train Accuracy')
plt.plot(history.history['val_accuracy'], label='Val Accuracy')
plt.title('Model Accuracy')
plt.xlabel('Epoch')
plt.ylabel('Accuracy')
plt.legend()

plt.subplot(1, 2, 2)
plt.plot(history.history['loss'], label='Train Loss')
plt.plot(history.history['val_loss'], label='Val Loss')
plt.title('Model Loss')
plt.xlabel('Epoch')
plt.ylabel('Loss')
plt.legend()

plt.tight_layout()
plt.savefig('training_history.png')
print(f"\nDone! Best model saved to '{MODEL_PATH}' and plot saved to 'training_history.png'.")