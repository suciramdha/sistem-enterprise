import logging

from dotenv import load_dotenv
from flask import Flask, jsonify
from flask_cors import CORS

from app.database import init_db
from app.routes.review_routes import review_bp


def create_app():
    load_dotenv()

    app = Flask(__name__)

    CORS(
        app,
        resources={r"/*": {"origins": [
            "http://localhost:5173",
            "http://localhost:5174",
            "http://localhost:4173",
            "http://localhost:4174"
            
        ]}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    )

    app.logger.setLevel(logging.INFO)

    init_db()
    app.register_blueprint(review_bp)

    @app.get("/health")
    def health():
        return jsonify({
            "status": "ok",
            "service": "review-service"
        })

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({
            "message": "Endpoint tidak ditemukan"
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(_error):
        return jsonify({
            "message": "Method tidak diizinkan untuk endpoint ini"
        }), 405

    return app
