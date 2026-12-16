<div align="center">

# 📚 Study Group Finder

### Find your study buddies. Build your group. Ace your courses! 🚀

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20App-success?style=for-the-badge&logo=firebase&logoColor=white)](https://study-group-finder-f60b2.web.app/)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%7C%20Firestore%20%7C%20Hosting-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![JavaScript](https://img.shields.io/badge/JavaScript-HTML%20%7C%20CSS%20%7C%20JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Scrum](https://img.shields.io/badge/Process-Scrum-blue?style=for-the-badge)

*A responsive web app that helps cybersecurity students at An-Najah National University find, propose, and join study groups for their courses.* 🎓

</div>

---

## 🌟 Why Study Group Finder?

Ever wanted to study with classmates but had no idea who to ask? 🤔
Study Group Finder brings everyone together in one friendly place:

- 🔎 **Find** groups for your course in seconds
- ✍️ **Propose** your own study or project group
- 🤝 **Join** with one click and let your teacher approve
- 👀 **Stay organized**: teachers see every group in their courses

## 🎬 Try It Live

| 🧑‍🎓 Student | 👨‍🏫 Teacher | 🛡️ Super Admin |
|---|---|---|
| [Open the student portal](https://study-group-finder-f60b2.web.app/) | [Open the teacher portal](https://study-group-finder-f60b2.web.app/teacher.html) | [Open the admin portal](https://study-group-finder-f60b2.web.app/admin.html) |

## 🧭 How It Works

1. 📝 **Sign up** with your `@stu.najah.edu` email and verify it
2. 📘 **Request a course** and wait for your Course Admin to approve
3. 💡 **Propose a group** (2 to 12 members) or **search** for an existing one
4. ✅ **Get approved** by the Course Admin and start studying together!

## ✨ Features

- 🔐 University-email sign-up with email verification, password reset, and Google sign-in
- 👩‍🏫 Teacher accounts approved by the Super Admin
- 🏫 Course management: create, edit, activate, and assign 1 to 3 Course Admins
- 📬 Course requests, group proposals, and join requests with approval flow
- 🔍 Search and filter approved groups by text, course, and type
- 🚦 Smart capacity control: full, closed, or cancelled groups block approvals
- 📊 A dashboard for each role and an activity log of decisions
- 🌗 Light and dark modes with your favorite accent color
- 📱 Works on screens from 360 px wide

## 👥 Roles

| Role | Superpowers |
|---|---|
| 🧑‍🎓 **Student** | Request courses, propose groups, search and join groups |
| 👨‍🏫 **Teacher (Course Admin)** | Review course requests, proposals, and join requests; manage groups |
| 🛡️ **Super Admin** | Approve teachers, manage courses, assign Course Admins, view the activity log |

## 🛠️ Tech Stack

| Layer | Tools |
|---|---|
| 🎨 Front-end | HTML, CSS, JavaScript |
| ⚙️ Back-end | Firebase Authentication, Cloud Firestore, security rules |
| ☁️ Hosting | Firebase Hosting |
| 🔄 Process | Scrum, with Discord for team chats |

## 🏗️ Architecture

```
👤 Users  ──►  🌐 Three role-based portals  ──►  🔥 Firebase
(Student, Teacher, Admin)   (Firebase Hosting)    (Auth + Firestore + Security Rules)
```

Security rules decide what each role can read or change, so permissions are checked on the server too. 🔒

## 🗄️ Database

Cloud Firestore collections: `users`, `profiles`, `courses`, `enrollments`, `groups`, and `activityLogs`.

## 🧪 Quality and Testing

| 📋 Requirements | 🧪 Test cases | 🎯 Types |
|---|---|---|
| 43 (32 functional, 11 non-functional) | 24 manual cases | 11 normal · 5 edge · 8 negative |

Every functional requirement is linked to a test case in the traceability matrix (`Study_Group_Finder_Test_Workbook_Enhanced.xlsx`). ✅

## 📸 Screenshots

> Add your screenshots here, for example: student dashboard, find a group, Course Admin review.

## 📁 Repository Contents

- 📄 `docs/`: requirements, modeling package, and final project document
- 🧪 `tests/`: test workbook (test plan, test cases, traceability matrix)
- 💻 Source files: `index.html`, `teacher.html`, `admin.html`, and supporting scripts and styles

## 👨‍💻 Meet the Team

| 😎 Name | 🆔 ID | 💪 Focus |
|---|---|---|
| **Isam Saed Muwahid** | 12505049 | Implementation, planning, and risk management |
| **Omar Haitham Yassen** | 12429101 | Requirements, modeling, and testing |

🎓 Software Engineering project at An-Najah National University, supervised by **Dr. Khitam Qadiri** (December 2026).

---

<div align="center">

Made with ❤️, ☕, and lots of late-night Discord calls.

⭐ If you like the project, give it a star!

</div>
