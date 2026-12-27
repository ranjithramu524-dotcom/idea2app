import re
from typing import Any, Dict, List, Optional


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_") or "item"


def _title(text: str) -> str:
    return " ".join(w.capitalize() for w in re.split(r"[\s_]+", text.strip()) if w)


def generate_clarification_questions(prompt: str, answers: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
    lower = prompt.lower()
    questions: List[Dict[str, Any]] = []

    if len(prompt.strip()) < 45 or not any(
        k in lower for k in ["admin", "user", "student", "customer", "employee", "patient", "doctor", "faculty", "member", "role"]
    ):
        questions.append(
            {
                "id": "user_roles",
                "question": "Who are the primary user roles in this application (e.g., Admin, Customer, Staff, Student)?",
                "options": ["End Users + Admin", "Students + Faculty + Admin", "Customers + Staff + Manager", "Single User Workspace"],
            }
        )

    if not any(k in lower for k in ["login", "register", "auth", "signup", "password", "oauth", "role"]):
        questions.append(
            {
                "id": "auth_mode",
                "question": "Do users need authentication and role-based access control?",
                "options": ["Email & Password + JWT + Roles (Recommended)", "Public Read + Admin Login", "No Authentication Required"],
            }
        )

    if not any(k in lower for k in ["upload", "file", "pdf", "image", "resume", "photo", "document"]):
        questions.append(
            {
                "id": "file_uploads",
                "question": "Does the application need file or document uploads (e.g., images, PDFs, resumes)?",
                "options": ["Yes, secure file upload required", "No file uploads needed"],
            }
        )

    if not any(k in lower for k in ["email", "notification", "payment", "stripe", "sms", "alert"]):
        questions.append(
            {
                "id": "integrations",
                "question": "Would you like email notifications or payment gateway hooks scaffolded?",
                "options": ["Email Notifications Only", "Email + Payment Gateway", "None for MVP"],
            }
        )

    needs_clarification = len(questions) > 0 and not answers
    enriched_prompt = prompt.strip()
    if answers:
        additions = [f"{k.replace('_', ' ').title()}: {v}" for k, v in answers.items() if v]
        if additions:
            enriched_prompt = f"{enriched_prompt}\n\nClarifications:\n- " + "\n- ".join(additions)

    return {
        "needs_clarification": needs_clarification,
        "clarity_score": max(35, 100 - len(questions) * 18) if not answers else 95,
        "questions": questions,
        "enriched_prompt": enriched_prompt,
    }


def _preset_blueprints() -> Dict[str, Dict[str, Any]]:
    return {
        "student": {
            "keywords": ["student", "faculty", "marks", "attendance", "resume", "course", "certificate"],
            "app_name": "CampusFlow Student Portal",
            "purpose": "End-to-end academic management platform enabling students to manage profiles, resumes, attendance, marks, courses, and certificates while faculty and admins manage academic records.",
            "target_users": ["Students", "Faculty Members", "Department Administrators"],
            "user_roles": [
                {"name": "student", "label": "Student", "permissions": ["view_own_profile", "upload_resume", "view_attendance", "view_marks", "enroll_courses", "download_certificates"]},
                {"name": "faculty", "label": "Faculty", "permissions": ["view_students", "mark_attendance", "update_marks", "manage_courses"]},
                {"name": "admin", "label": "Admin", "permissions": ["manage_students", "manage_departments", "manage_faculty", "issue_certificates", "view_analytics"]},
            ],
            "entities": [
                {
                    "name": "users",
                    "label": "Users",
                    "description": "Core authentication accounts with role-based access.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "email", "type": "string", "unique": True, "required": True},
                        {"name": "password_hash", "type": "string", "required": True, "secret": True},
                        {"name": "role", "type": "string", "required": True, "default": "student"},
                        {"name": "created_at", "type": "datetime", "required": True},
                    ],
                },
                {
                    "name": "students",
                    "label": "Students",
                    "description": "Student academic profile, department, register number, and resume.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "user_id", "type": "integer", "foreign_key": "users.id", "required": True},
                        {"name": "register_number", "type": "string", "unique": True, "required": True},
                        {"name": "department", "type": "string", "required": True},
                        {"name": "semester", "type": "integer", "required": True, "default": 1},
                        {"name": "resume_url", "type": "string", "required": False, "is_file": True},
                        {"name": "attendance_rate", "type": "float", "required": False, "default": 92.0},
                    ],
                },
                {
                    "name": "courses",
                    "label": "Courses",
                    "description": "Academic courses offered across departments.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "course_code", "type": "string", "unique": True, "required": True},
                        {"name": "course_name", "type": "string", "required": True},
                        {"name": "department", "type": "string", "required": True},
                        {"name": "credits", "type": "integer", "required": True, "default": 4},
                        {"name": "description", "type": "text", "required": False},
                    ],
                },
                {
                    "name": "enrollments",
                    "label": "Enrollments",
                    "description": "Links students to courses with marks, attendance, and certificate status.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "student_id", "type": "integer", "foreign_key": "students.id", "required": True},
                        {"name": "course_id", "type": "integer", "foreign_key": "courses.id", "required": True},
                        {"name": "marks", "type": "float", "required": False, "default": 0.0},
                        {"name": "attendance_pct", "type": "float", "required": False, "default": 100.0},
                        {"name": "certificate_issued", "type": "boolean", "required": True, "default": False},
                        {"name": "enrollment_date", "type": "datetime", "required": True},
                    ],
                },
                {
                    "name": "attendance_logs",
                    "label": "Attendance Logs",
                    "description": "Daily attendance records marked by faculty.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "student_id", "type": "integer", "foreign_key": "students.id", "required": True},
                        {"name": "course_id", "type": "integer", "foreign_key": "courses.id", "required": True},
                        {"name": "date", "type": "date", "required": True},
                        {"name": "status", "type": "string", "required": True, "default": "Present"},
                    ],
                },
            ],
            "sample_records": {
                "students": [
                    {"id": 1, "register_number": "CS2026001", "name": "Aarav Sharma", "department": "Computer Science", "semester": 6, "attendance_rate": 94.5, "resume_url": "aarav_resume.pdf"},
                    {"id": 2, "register_number": "EC2026014", "name": "Priya Nair", "department": "Electronics", "semester": 4, "attendance_rate": 89.0, "resume_url": "priya_cv.pdf"},
                    {"id": 3, "register_number": "AI2026008", "name": "Lucas Vance", "department": "Artificial Intelligence", "semester": 6, "attendance_rate": 96.2, "resume_url": ""},
                ],
                "courses": [
                    {"id": 1, "course_code": "CS601", "course_name": "Distributed Systems", "department": "Computer Science", "credits": 4},
                    {"id": 2, "course_code": "AI604", "course_name": "Applied Machine Learning", "department": "Artificial Intelligence", "credits": 4},
                    {"id": 3, "course_code": "EC402", "course_name": "Embedded Signal Processing", "department": "Electronics", "credits": 3},
                ],
                "enrollments": [
                    {"id": 1, "student_id": 1, "course_id": 1, "marks": 91.5, "attendance_pct": 95.0, "certificate_issued": True},
                    {"id": 2, "student_id": 2, "course_id": 3, "marks": 86.0, "attendance_pct": 89.0, "certificate_issued": False},
                ],
            },
        },
        "food": {
            "keywords": ["food", "restaurant", "menu", "order", "cart", "delivery", "meal", "dish"],
            "app_name": "CraveRoute Food Ordering",
            "purpose": "Multi-restaurant online food ordering and real-time delivery tracking platform for hungry customers, kitchen partners, and couriers.",
            "target_users": ["Customers", "Restaurant Owners", "Delivery Partners", "Platform Admins"],
            "user_roles": [
                {"name": "customer", "label": "Customer", "permissions": ["browse_restaurants", "manage_cart", "place_order", "track_order"]},
                {"name": "restaurant", "label": "Restaurant Partner", "permissions": ["manage_menu", "accept_orders", "update_prep_status"]},
                {"name": "admin", "label": "Admin", "permissions": ["manage_restaurants", "view_revenue", "resolve_disputes"]},
            ],
            "entities": [
                {
                    "name": "users",
                    "label": "Users",
                    "description": "Customers, restaurant owners, and admins.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "email", "type": "string", "unique": True, "required": True},
                        {"name": "password_hash", "type": "string", "required": True, "secret": True},
                        {"name": "role", "type": "string", "required": True, "default": "customer"},
                        {"name": "created_at", "type": "datetime", "required": True},
                    ],
                },
                {
                    "name": "restaurants",
                    "label": "Restaurants",
                    "description": "Partner restaurants with cuisine, rating, and delivery ETA.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "cuisine", "type": "string", "required": True},
                        {"name": "rating", "type": "float", "required": True, "default": 4.6},
                        {"name": "eta_minutes", "type": "integer", "required": True, "default": 25},
                        {"name": "is_open", "type": "boolean", "required": True, "default": True},
                    ],
                },
                {
                    "name": "menu_items",
                    "label": "Menu Items",
                    "description": "Dishes available per restaurant.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "restaurant_id", "type": "integer", "foreign_key": "restaurants.id", "required": True},
                        {"name": "item_name", "type": "string", "required": True},
                        {"name": "category", "type": "string", "required": True},
                        {"name": "price", "type": "float", "required": True},
                        {"name": "available", "type": "boolean", "required": True, "default": True},
                    ],
                },
                {
                    "name": "orders",
                    "label": "Orders",
                    "description": "Customer food orders with status tracking and totals.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "customer_id", "type": "integer", "foreign_key": "users.id", "required": True},
                        {"name": "restaurant_id", "type": "integer", "foreign_key": "restaurants.id", "required": True},
                        {"name": "items_summary", "type": "text", "required": True},
                        {"name": "total_amount", "type": "float", "required": True},
                        {"name": "status", "type": "string", "required": True, "default": "Preparing"},
                        {"name": "created_at", "type": "datetime", "required": True},
                    ],
                },
            ],
            "sample_records": {
                "restaurants": [
                    {"id": 1, "name": "Saffron Hearth", "cuisine": "Modern Indian", "rating": 4.8, "eta_minutes": 24, "is_open": True},
                    {"id": 2, "name": "Neon Ramen Bar", "cuisine": "Japanese", "rating": 4.7, "eta_minutes": 20, "is_open": True},
                ],
                "menu_items": [
                    {"id": 1, "restaurant_id": 1, "item_name": "Truffle Butter Paneer Bowl", "category": "Mains", "price": 14.5, "available": True},
                    {"id": 2, "restaurant_id": 2, "item_name": "Spicy Miso Tonkotsu", "category": "Ramen", "price": 16.0, "available": True},
                ],
                "orders": [
                    {"id": 101, "customer_id": 1, "restaurant_id": 1, "items_summary": "2x Truffle Butter Paneer Bowl", "total_amount": 29.0, "status": "Out for Delivery"},
                ],
            },
        },
        "attendance": {
            "keywords": ["employee", "hr", "payroll", "leave", "shift", "checkin", "workforce", "attendance dashboard"],
            "app_name": "PulseHR Attendance Suite",
            "purpose": "Workforce attendance tracking, shift scheduling, and leave approval dashboard for employees, managers, and HR teams.",
            "target_users": ["Employees", "Team Managers", "HR Administrators"],
            "user_roles": [
                {"name": "employee", "label": "Employee", "permissions": ["check_in_out", "request_leave", "view_own_timesheets"]},
                {"name": "manager", "label": "Manager", "permissions": ["approve_leave", "view_team_attendance", "manage_shifts"]},
                {"name": "hr_admin", "label": "HR Admin", "permissions": ["manage_employees", "export_payroll_reports", "configure_policies"]},
            ],
            "entities": [
                {
                    "name": "users",
                    "label": "Users",
                    "description": "Authenticated workforce accounts.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "email", "type": "string", "unique": True, "required": True},
                        {"name": "password_hash", "type": "string", "required": True, "secret": True},
                        {"name": "role", "type": "string", "required": True, "default": "employee"},
                        {"name": "created_at", "type": "datetime", "required": True},
                    ],
                },
                {
                    "name": "employees",
                    "label": "Employees",
                    "description": "Employee directory with department and shift.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "user_id", "type": "integer", "foreign_key": "users.id", "required": True},
                        {"name": "employee_code", "type": "string", "unique": True, "required": True},
                        {"name": "department", "type": "string", "required": True},
                        {"name": "designation", "type": "string", "required": True},
                        {"name": "work_mode", "type": "string", "required": True, "default": "Hybrid"},
                    ],
                },
                {
                    "name": "attendance_records",
                    "label": "Attendance Records",
                    "description": "Check-in and check-out logs with worked hours.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "employee_id", "type": "integer", "foreign_key": "employees.id", "required": True},
                        {"name": "work_date", "type": "date", "required": True},
                        {"name": "check_in", "type": "string", "required": True},
                        {"name": "check_out", "type": "string", "required": False},
                        {"name": "hours_worked", "type": "float", "required": False, "default": 8.0},
                        {"name": "status", "type": "string", "required": True, "default": "Present"},
                    ],
                },
                {
                    "name": "leave_requests",
                    "label": "Leave Requests",
                    "description": "Paid time off and sick leave workflow.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "employee_id", "type": "integer", "foreign_key": "employees.id", "required": True},
                        {"name": "leave_type", "type": "string", "required": True},
                        {"name": "start_date", "type": "date", "required": True},
                        {"name": "end_date", "type": "date", "required": True},
                        {"name": "reason", "type": "text", "required": True},
                        {"name": "status", "type": "string", "required": True, "default": "Pending"},
                    ],
                },
            ],
            "sample_records": {
                "employees": [
                    {"id": 1, "employee_code": "EMP-101", "name": "Maya Lin", "department": "Engineering", "designation": "Senior Developer", "work_mode": "Remote"},
                    {"id": 2, "employee_code": "EMP-102", "name": "Daniel Brooks", "department": "Product", "designation": "Product Manager", "work_mode": "Hybrid"},
                ],
                "attendance_records": [
                    {"id": 1, "employee_id": 1, "work_date": "2026-12-26", "check_in": "09:02", "check_out": "17:45", "hours_worked": 8.7, "status": "Present"},
                ],
                "leave_requests": [
                    {"id": 1, "employee_id": 2, "leave_type": "Annual Leave", "start_date": "2026-12-29", "end_date": "2026-12-30", "reason": "Year-end travel", "status": "Approved"},
                ],
            },
        },
        "learning": {
            "keywords": ["learning", "quiz", "lesson", "tutor", "lms", "study", "flashcard", "ai-powered learning"],
            "app_name": "MindSpark AI Academy",
            "purpose": "Interactive AI-assisted learning platform featuring adaptive lessons, progress tracking, quizzes, and verified course completion.",
            "target_users": ["Learners", "Instructors", "Platform Admins"],
            "user_roles": [
                {"name": "learner", "label": "Learner", "permissions": ["enroll_courses", "complete_lessons", "take_quizzes", "ask_ai_tutor"]},
                {"name": "instructor", "label": "Instructor", "permissions": ["create_courses", "publish_lessons", "grade_assessments"]},
                {"name": "admin", "label": "Admin", "permissions": ["manage_platform", "review_courses", "view_engagement"]},
            ],
            "entities": [
                {
                    "name": "users",
                    "label": "Users",
                    "description": "Learners, instructors, and admins.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "email", "type": "string", "unique": True, "required": True},
                        {"name": "password_hash", "type": "string", "required": True, "secret": True},
                        {"name": "role", "type": "string", "required": True, "default": "learner"},
                        {"name": "created_at", "type": "datetime", "required": True},
                    ],
                },
                {
                    "name": "courses",
                    "label": "Courses",
                    "description": "Structured learning tracks.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "title", "type": "string", "required": True},
                        {"name": "category", "type": "string", "required": True},
                        {"name": "difficulty", "type": "string", "required": True, "default": "Intermediate"},
                        {"name": "instructor_name", "type": "string", "required": True},
                    ],
                },
                {
                    "name": "lessons",
                    "label": "Lessons",
                    "description": "Course modules and interactive content.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "course_id", "type": "integer", "foreign_key": "courses.id", "required": True},
                        {"name": "title", "type": "string", "required": True},
                        {"name": "duration_minutes", "type": "integer", "required": True, "default": 15},
                        {"name": "summary", "type": "text", "required": True},
                    ],
                },
                {
                    "name": "quiz_attempts",
                    "label": "Quiz Attempts",
                    "description": "Learner quiz scores and AI feedback.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "user_id", "type": "integer", "foreign_key": "users.id", "required": True},
                        {"name": "course_id", "type": "integer", "foreign_key": "courses.id", "required": True},
                        {"name": "score", "type": "float", "required": True},
                        {"name": "passed", "type": "boolean", "required": True, "default": True},
                    ],
                },
            ],
            "sample_records": {
                "courses": [
                    {"id": 1, "title": "Full-Stack AI Product Engineering", "category": "AI Engineering", "difficulty": "Intermediate", "instructor_name": "Dr. Elena Rostova"},
                    {"id": 2, "title": "Data Visualization & Storytelling", "category": "Data Science", "difficulty": "Beginner", "instructor_name": "Samir Patel"},
                ],
                "lessons": [
                    {"id": 1, "course_id": 1, "title": "Structured LLM Outputs & Schemas", "duration_minutes": 18, "summary": "Designing deterministic JSON contracts for production apps."},
                ],
                "quiz_attempts": [
                    {"id": 1, "user_id": 1, "course_id": 1, "score": 94.0, "passed": True},
                ],
            },
        },
        "hospital": {
            "keywords": ["hospital", "doctor", "patient", "appointment", "clinic", "medical", "prescription", "booking"],
            "app_name": "CareSync Clinic & Appointment Hub",
            "purpose": "HIPAA-conscious hospital appointment booking, doctor schedule management, and digital prescription portal for patients and clinical staff.",
            "target_users": ["Patients", "Doctors", "Receptionists / Admins"],
            "user_roles": [
                {"name": "patient", "label": "Patient", "permissions": ["search_doctors", "book_appointment", "view_prescriptions", "cancel_appointment"]},
                {"name": "doctor", "label": "Doctor", "permissions": ["view_schedule", "update_consultation", "issue_prescription"]},
                {"name": "admin", "label": "Hospital Admin", "permissions": ["manage_doctors", "manage_departments", "oversee_appointments"]},
            ],
            "entities": [
                {
                    "name": "users",
                    "label": "Users",
                    "description": "Patients, doctors, and hospital staff.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "email", "type": "string", "unique": True, "required": True},
                        {"name": "password_hash", "type": "string", "required": True, "secret": True},
                        {"name": "role", "type": "string", "required": True, "default": "patient"},
                        {"name": "created_at", "type": "datetime", "required": True},
                    ],
                },
                {
                    "name": "doctors",
                    "label": "Doctors",
                    "description": "Specialists, departments, and consultation fees.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "name", "type": "string", "required": True},
                        {"name": "specialty", "type": "string", "required": True},
                        {"name": "department", "type": "string", "required": True},
                        {"name": "available_days", "type": "string", "required": True, "default": "Mon-Fri"},
                        {"name": "consultation_fee", "type": "float", "required": True, "default": 75.0},
                    ],
                },
                {
                    "name": "appointments",
                    "label": "Appointments",
                    "description": "Scheduled patient visits.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "patient_id", "type": "integer", "foreign_key": "users.id", "required": True},
                        {"name": "doctor_id", "type": "integer", "foreign_key": "doctors.id", "required": True},
                        {"name": "appointment_date", "type": "date", "required": True},
                        {"name": "time_slot", "type": "string", "required": True},
                        {"name": "symptoms", "type": "text", "required": False},
                        {"name": "status", "type": "string", "required": True, "default": "Confirmed"},
                    ],
                },
                {
                    "name": "prescriptions",
                    "label": "Prescriptions",
                    "description": "Clinical notes and medication instructions.",
                    "fields": [
                        {"name": "id", "type": "integer", "primary_key": True, "required": True},
                        {"name": "appointment_id", "type": "integer", "foreign_key": "appointments.id", "required": True},
                        {"name": "diagnosis", "type": "string", "required": True},
                        {"name": "medications", "type": "text", "required": True},
                        {"name": "issued_at", "type": "datetime", "required": True},
                    ],
                },
            ],
            "sample_records": {
                "doctors": [
                    {"id": 1, "name": "Dr. Kavya Menon", "specialty": "Cardiology", "department": "Heart Care", "available_days": "Mon-Fri", "consultation_fee": 90.0},
                    {"id": 2, "name": "Dr. Marcus Chen", "specialty": "Dermatology", "department": "Skin & Wellness", "available_days": "Tue-Sat", "consultation_fee": 70.0},
                ],
                "appointments": [
                    {"id": 1, "patient_id": 1, "doctor_id": 1, "appointment_date": "2026-12-28", "time_slot": "10:30 AM", "symptoms": "Routine cardiac checkup", "status": "Confirmed"},
                ],
            },
        },
    }


def _build_dynamic_custom_blueprint(prompt: str, project_name: Optional[str] = None) -> Dict[str, Any]:
    """Synthesize a tailored domain blueprint for arbitrary user prompts."""
    words = re.findall(r"[A-Za-z][A-Za-z0-9_-]{2,}", prompt)
    stop_words = {
        "build", "create", "make", "design", "develop", "application", "app", "system",
        "platform", "website", "web", "where", "users", "user", "should", "able", "that",
        "with", "from", "their", "they", "have", "this", "into", "manage", "track", "view",
    }
    nouns = []
    for w in words:
        lw = w.lower()
        if lw not in stop_words and lw not in nouns:
            nouns.append(lw)

    primary = nouns[0] if nouns else "record"
    secondary = nouns[1] if len(nouns) > 1 else "category"
    tertiary = nouns[2] if len(nouns) > 2 else "activity"

    primary_plural = primary if primary.endswith("s") else f"{primary}s"
    secondary_plural = secondary if secondary.endswith("s") else f"{secondary}s"
    app_title = project_name or f"{_title(primary)}Flow Studio"

    return {
        "app_name": app_title,
        "purpose": prompt.strip()[:400],
        "target_users": ["End Users", "Staff / Operators", "Administrators"],
        "user_roles": [
            {"name": "member", "label": "Standard User", "permissions": [f"create_{primary}", f"view_{primary_plural}", "update_own_profile"]},
            {"name": "admin", "label": "Administrator", "permissions": ["manage_all_records", "manage_users", "view_analytics", "export_reports"]},
        ],
        "entities": [
            {
                "name": "users",
                "label": "Users",
                "description": "Authenticated user accounts and roles.",
                "fields": [
                    {"name": "id", "type": "integer", "primary_key": True, "required": True},
                    {"name": "name", "type": "string", "required": True},
                    {"name": "email", "type": "string", "unique": True, "required": True},
                    {"name": "password_hash", "type": "string", "required": True, "secret": True},
                    {"name": "role", "type": "string", "required": True, "default": "member"},
                    {"name": "created_at", "type": "datetime", "required": True},
                ],
            },
            {
                "name": _slug(primary_plural),
                "label": _title(primary_plural),
                "description": f"Primary {_title(primary)} records managed by the application.",
                "fields": [
                    {"name": "id", "type": "integer", "primary_key": True, "required": True},
                    {"name": "owner_id", "type": "integer", "foreign_key": "users.id", "required": True},
                    {"name": "title", "type": "string", "required": True},
                    {"name": "category", "type": "string", "required": True, "default": _title(secondary)},
                    {"name": "status", "type": "string", "required": True, "default": "Active"},
                    {"name": "notes", "type": "text", "required": False},
                    {"name": "created_at", "type": "datetime", "required": True},
                ],
            },
            {
                "name": _slug(secondary_plural),
                "label": _title(secondary_plural),
                "description": f"Supporting {_title(secondary)} configuration and items.",
                "fields": [
                    {"name": "id", "type": "integer", "primary_key": True, "required": True},
                    {"name": "name", "type": "string", "required": True},
                    {"name": "description", "type": "text", "required": False},
                    {"name": "priority", "type": "integer", "required": True, "default": 1},
                ],
            },
        ],
        "sample_records": {
            _slug(primary_plural): [
                {"id": 1, "owner_id": 1, "title": f"Sample {_title(primary)} #1", "category": _title(secondary), "status": "Active", "notes": f"Generated for {_title(tertiary)} workflow"},
                {"id": 2, "owner_id": 1, "title": f"Sample {_title(primary)} #2", "category": _title(secondary), "status": "Pending", "notes": "Ready for review"},
            ],
            _slug(secondary_plural): [
                {"id": 1, "name": f"Default {_title(secondary)}", "description": "Primary group", "priority": 1},
            ],
        },
    }


def build_structured_specification(
    prompt: str,
    supporting_document_text: Optional[str] = None,
    app_type: str = "Full-Stack Web App",
    design_preferences: Optional[Dict[str, Any]] = None,
    database_preference: str = "PostgreSQL",
    auth_requirements: Optional[Dict[str, Any]] = None,
    external_apis_needed: bool = False,
    project_name: Optional[str] = None,
) -> Dict[str, Any]:
    combined = f"{prompt}\n{supporting_document_text or ''}".lower()
    presets = _preset_blueprints()

    matched_preset = None
    best_score = 0
    for _, preset in presets.items():
        score = sum(1 for kw in preset["keywords"] if kw in combined)
        if score > best_score:
            best_score = score
            matched_preset = preset

    base = matched_preset if best_score >= 2 else _build_dynamic_custom_blueprint(prompt, project_name=project_name)
    app_name = project_name or base["app_name"]

    entities = base["entities"]
    domain_entities = [e for e in entities if e["name"] != "users"]
    roles = base["user_roles"]
    has_upload = any(k in combined for k in ["upload", "resume", "file", "pdf", "document", "image", "certificate"])

    pages = [
        {"id": "page_overview", "name": "Dashboard Overview", "route": "/dashboard", "role_access": [r["name"] for r in roles], "type": "dashboard", "description": "KPI cards, analytics charts, and recent activity feed."},
    ]
    for ent in domain_entities:
        pages.append(
            {
                "id": f"page_{ent['name']}",
                "name": f"{ent['label']} Manager",
                "route": f"/{ent['name']}",
                "role_access": [r["name"] for r in roles],
                "type": "crud_table",
                "entity": ent["name"],
                "description": f"Search, filter, create, edit, and delete {ent['label'].lower()}.",
            }
        )
    if has_upload:
        pages.append(
            {
                "id": "page_files",
                "name": "Documents & Uploads",
                "route": "/documents",
                "role_access": [r["name"] for r in roles],
                "type": "file_upload",
                "description": "Secure document upload, preview, and download manager.",
            }
        )
    pages.extend(
        [
            {"id": "page_auth", "name": "Authentication", "route": "/login", "role_access": ["public"], "type": "auth", "description": "User registration, login, and role session setup."},
            {"id": "page_profile", "name": "Profile & Settings", "route": "/settings", "role_access": [r["name"] for r in roles], "type": "settings", "description": "Account preferences, security, and notifications."},
        ]
    )

    relationships = []
    for ent in entities:
        for field in ent.get("fields", []):
            fk = field.get("foreign_key")
            if fk and "." in fk:
                target_table, target_col = fk.split(".", 1)
                relationships.append(
                    {
                        "from_table": ent["name"],
                        "from_column": field["name"],
                        "to_table": target_table,
                        "to_column": target_col,
                        "cardinality": "many-to-one",
                    }
                )

    core_features = [
        f"Role-based authentication ({', '.join(r['label'] for r in roles)}) with JWT sessions",
        f"Interactive {app_name} Analytics Dashboard with real-time KPIs",
    ]
    for ent in domain_entities:
        core_features.append(f"Full CRUD management with search & validation for {ent['label']}")
    if has_upload:
        core_features.append("Secure file upload & metadata storage")
    if external_apis_needed:
        core_features.append("Server-side external API integration hub (email & notifications)")

    api_requirements = [
        {"method": "POST", "path": "/api/auth/register", "description": "Register a new user account", "auth_required": False},
        {"method": "POST", "path": "/api/auth/login", "description": "Authenticate and issue JWT access token", "auth_required": False},
        {"method": "GET", "path": "/api/auth/me", "description": "Retrieve current user profile", "auth_required": True},
    ]
    for ent in domain_entities:
        name = ent["name"]
        api_requirements.extend(
            [
                {"method": "GET", "path": f"/api/{name}", "description": f"List and filter {ent['label']}", "auth_required": True},
                {"method": "POST", "path": f"/api/{name}", "description": f"Create a new {ent['label']} record", "auth_required": True},
                {"method": "PUT", "path": f"/api/{name}/{{id}}", "description": f"Update {ent['label']} record", "auth_required": True},
                {"method": "DELETE", "path": f"/api/{name}/{{id}}", "description": f"Delete {ent['label']} record", "auth_required": True},
            ]
        )
    if has_upload:
        api_requirements.append(
            {"method": "POST", "path": "/api/files/upload", "description": "Upload and validate user document/resume", "auth_required": True}
        )

    business_rules = [
        "Every protected API route verifies a valid JWT token and enforces role permissions.",
        "Duplicate emails and unique identifiers are rejected with HTTP 409 Conflict.",
        "All form payloads are validated server-side via Pydantic and client-side via Zod.",
        "Foreign-key references must exist before creating dependent records.",
    ]
    if has_upload:
        business_rules.append("Uploaded files are restricted by MIME type and max size (5 MB) and stored outside webroot.")

    validation_rules = []
    for ent in entities:
        for f in ent["fields"]:
            if f.get("required") and not f.get("primary_key") and not f.get("secret"):
                rule = f"{ent['name']}.{f['name']} is required ({f['type']})"
                if f.get("unique"):
                    rule += " and must be unique"
                validation_rules.append(rule)

    # Requirement-to-application mapping for Feature D
    req_sentences = [s.strip() for s in re.split(r"[.\n;]+", prompt) if len(s.strip()) > 6][:8]
    requirement_mapping = []
    for idx, sentence in enumerate(req_sentences):
        sl = sentence.lower()
        mapped_page = pages[0]["route"]
        mapped_entity = domain_entities[0]["name"] if domain_entities else "users"
        mapped_api = f"/api/{mapped_entity}"
        for ent in domain_entities:
            if ent["name"].rstrip("s") in sl or ent["label"].lower().rstrip("s") in sl:
                mapped_entity = ent["name"]
                mapped_page = f"/{ent['name']}"
                mapped_api = f"/api/{ent['name']}"
                break
        if any(k in sl for k in ["register", "login", "auth", "account"]):
            mapped_page = "/login"
            mapped_entity = "users"
            mapped_api = "/api/auth/register"
        elif any(k in sl for k in ["upload", "resume", "file", "certificate"]):
            mapped_page = "/documents" if has_upload else mapped_page
            mapped_api = "/api/files/upload" if has_upload else mapped_api

        requirement_mapping.append(
            {
                "id": f"REQ-{idx + 1}",
                "requirement": sentence,
                "page": mapped_page,
                "entity": mapped_entity,
                "api": mapped_api,
                "workflow_step": f"step_{idx + 1}",
            }
        )

    return {
        "app_name": app_name,
        "app_type": app_type,
        "database_preference": database_preference,
        "purpose": base["purpose"],
        "target_users": base["target_users"],
        "user_roles": roles,
        "core_features": core_features,
        "pages": pages,
        "navigation_structure": [
            {"label": p["name"], "route": p["route"], "icon": p["type"]} for p in pages if p["type"] != "auth"
        ],
        "user_workflows": [
            f"User registers or logs in at /login -> receives JWT -> redirected to /dashboard",
            f"User creates/updates records in {domain_entities[0]['label']} -> validated -> persisted in {database_preference}",
        ],
        "business_rules": business_rules,
        "data_entities": entities,
        "database_relationships": relationships,
        "api_requirements": api_requirements,
        "security_requirements": [
            "bcrypt password hashing (cost 12)",
            "JWT bearer token authentication",
            "Role-based authorization middleware",
            "XSS output escaping & SQLAlchemy parameterized queries",
            "API rate limiting and CORS origin allowlisting",
        ],
        "validation_rules": validation_rules[:16],
        "sample_records": base.get("sample_records", {}),
        "requirement_mapping": requirement_mapping,
        "design_preferences": design_preferences or {
            "theme": "obsidian-violet",
            "accent_color": "#8b5cf6",
            "secondary_color": "#06b6d4",
            "font": "Inter",
            "layout": "sidebar-dashboard",
        },
        "auth_requirements": auth_requirements or {"enabled": True, "jwt": True, "email_verification": True},
        "external_apis_needed": external_apis_needed,
        "has_file_upload": has_upload,
    }
