"""
Local development server for Birthday Surprise app.
Run:  python server.py
Then open http://localhost:8083 in your browser.

NOTE: The actual deployed site on GitHub Pages does NOT use this file.
      This is only for testing locally before you push.
      (Port changed from 8080 -> 8083: 8080 is already in use by a local
      Docker service on this machine.)
"""
from flask import Flask, send_from_directory
import os

app = Flask(__name__)
ROOT = os.path.dirname(os.path.abspath(__file__))

@app.route('/')
def index():
    return send_from_directory(ROOT, 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory(ROOT, path)

if __name__ == '__main__':
    print("\n[Birthday Surprise] Local server running")
    print("   Open: http://localhost:8083\n")
    app.run(host='0.0.0.0', port=8083, debug=False)
