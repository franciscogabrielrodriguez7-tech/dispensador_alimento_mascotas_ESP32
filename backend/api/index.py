# Vercel serverless entry point.
# Vercel's Python runtime discovers the `app` name at module level.
import os
import sys

# Put the backend root on sys.path so `from app.xxx import yyy` resolves.
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app.main import app  # noqa: F401
