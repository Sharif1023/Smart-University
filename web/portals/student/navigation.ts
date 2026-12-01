

export const studentModules = [
  {
    key: "enrollment",
    title: "Enrollment",
    description:
      "Choose courses, retake or recourse a previous course, and manage your semester.",
  },
  {
    key: "evaluations",
    title: "Course Evaluation",
    description:
      "Send confidential course and teacher feedback during an open evaluation period.",
  },
  {
    key: "courses",
    title: "My Courses",
    description: "Your approved courses, sections, teachers and credits.",
  },
  {
    key: "lessons",
    title: "Lesson Plan",
    description: "Find your course syllabus, notes and learning materials.",
  },
  {
    key: "attendance",
    title: "Attendance",
    description:
      "View recorded classes and follow an attendance correction request.",
  },
  {
    key: "class-routine",
    title: "Class Routine",
    description: "Your published weekly schedule, rooms and teachers.",
  },
  {
    key: "exam-routine",
    title: "Exam Routine",
    description: "Published midterm, final and lab examinations.",
  },
  {
    key: "results",
    title: "Results",
    description: "Published marks, grades and semester results.",
  },
  {
    key: "reports",
    title: "Reports",
    description:
      "Download your transcript, enrollment report and approved admit card.",
  },
  {
    key: "accounts",
    title: "Student Accounts",
    description:
      "Understand your invoices, verified payments and outstanding dues.",
  },
  {
    key: "email",
    title: "University Email",
    description:
      "Your assigned email account and university recovery instructions.",
  },
  {
    key: "helpdesk",
    title: "Complaint / Helpdesk",
    description: "Open a ticket, read staff replies and track resolution.",
  },
  {
    key: "notices",
    title: "Notices",
    description:
      "University, department and course announcements relevant to you.",
  },
  {
    key: "library",
    title: "Library",
    description:
      "Search books and check your borrowing history, due dates and fines.",
  },
  {
    key: "advising",
    title: "Academic Advising",
    description: "Contact your assigned advisor and request a meeting.",
  },
  {
    key: "thesis",
    title: "Thesis Management",
    description: "Submit your topic, see your supervisor and share thesis work for feedback.",
  },
  {
    key: "digital-id",
    title: "Digital Student ID",
    description: "Create a temporary verification QR and manage its validity.",
  },
  {
    key: "graduation",
    title: "Graduation Tracker",
    description:
      "Review approved curriculum requirements and published course completion.",
  },
] as const;

export const studentNavigation = {
  overview: "Home",
  "student/semester": "My Semester",
  "student/results": "Results",
  "student/accounts": "Payments",
  services: "Campus Services",
  profile: "Profile",
  "student/settings": "Settings",
};
