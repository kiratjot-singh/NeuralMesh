FROM python:3.13-slim
WORKDIR /app
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu
COPY inference-service/requirements.txt .
# Must match the version that saved the router's .pkl files
RUN pip install --no-cache-dir -r requirements.txt scikit-learn==1.9.0
COPY ml_router ml_router
COPY inference-service inference-service
COPY benchmark benchmark
WORKDIR /app/inference-service
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
