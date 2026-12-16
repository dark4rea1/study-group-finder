# Study Group Finder

A responsive web application that helps cybersecurity students at An-Najah National University find, propose, and join study groups for their courses. Teachers approve courses and groups, and a Super Admin manages the platform.

Software Engineering course project (Dr. Khitam Qadiri), December 2026.

## Live Demo

| Portal | Role | Link |
|---|---|---|
| Student | Student | https://study-group-finder-f60b2.web.app/ |
| Teacher | Course Admin | https://study-group-finder-f60b2.web.app/teacher.html |
| Admin | Super Admin | https://study-group-finder-f60b2.web.app/admin.html |

## The Problem

Students in the same course have no organized way to find each other. Study groups are arranged informally, so places are unclear, membership is not controlled, and course staff cannot see which groups exist.

## Features

- Registration restricted to `@stu.najah.edu` emails, with email verification, password reset, and Google sign-in
- Teacher registration with Super Admin approval before login
- Course management: create, edit, activate or deactivate courses, allow project groups, and assign 1 to 3 Course Admins per course
- Course requests approved by a Course Admin
- Group proposals (capacity 2 to 12) that stay Pending until approved
- Search and filter approved groups, join requests, and leave group
- Capacity control: a full, closed, or cancelled group blocks approvals
- Role-based dashboards and an activity log of approvals and rejections
- Light and dark display modes
- Works on screens from 360 px wide

## Roles

| Role | What they can do |
|---|---|
| Student | Request courses, propose groups, search and join groups |
| Teacher (Course Admin) | Review course requests, proposals, and join requests for assigned courses; manage groups |
| Super Admin | Approve teachers, manage courses, assign Course Admins, view the activity log |

## Tech Stack

- **Front-end:** HTML, CSS, JavaScript
- **Back-end:** Firebase Authentication, Cloud Firestore, Firestore security rules
- **Hosting:** Firebase Hosting
- **Process:** Scrum (incremental development), Discord for team coordination

## Architecture

Three role-based portals served by Firebase Hosting connect to Firebase. Security rules decide what each role can read or change, so permissions are checked on the server and not only in the interface.

## Database (Cloud Firestore)

Collections: `users`, `profiles`, `courses`, `enrollments`, `groups`, `activityLogs`.

## Quality and Testing

- 43 requirements: 32 functional and 11 non-functional
- 24 manual test cases (11 normal, 5 edge, 8 negative) linked to the requirements in a traceability matrix
- Test workbook: `Study_Group_Finder_Test_Workbook_Enhanced.xlsx`

## Repository Contents

- `docs/` Requirements, modeling package, final project document
- `tests/` Test workbook (test plan, test cases, traceability matrix)
- Source files: `index.html`, `teacher.html`, `admin.html`, and supporting scripts and styles

## Team

| Name | Student ID | Main Responsibility |
|---|---|---|
| Isam Saed Muwahid | 12505049 | Implementation, planning, and risk management |
| Omar Haitham Yassen | 12429101 | Requirements, modeling, and testing |

## License

Academic project. Add a license here if you plan to share the code publicly.
