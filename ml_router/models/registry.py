import os

# NVIDIA NIM model IDs. Override with environment variables if needed.
MODELS = {
    "FAST": {
        "name": os.getenv("NIM_MODEL_FAST", "nvidia/nemotron-3.5-lightning-30b-a3b")
    },
    "BALANCED": {
        "name": os.getenv("NIM_MODEL_BALANCED", "poolside/laguna-xs-2.1")
    },
    "PREMIUM": {
        "name": os.getenv("NIM_MODEL_PREMIUM", "nvidia/nemotron-3.5-super-vl-120b-a12b")
    }
}
