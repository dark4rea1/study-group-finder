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

## 📑 Table of Contents

- [Why Study Group Finder?](#-why-study-group-finder)
- [Try It Live](#-try-it-live)
- [Project Video](#-project-video)
- [How It Works](#-how-it-works)
- [Features](#-features)
- [Roles](#-roles)
- [Tech Stack](#️-tech-stack)
- [Architecture](#️-architecture)
- [Database](#️-database)
- [Quality and Testing](#-quality-and-testing)
- [Project Milestones](#-project-milestones)
- [Screenshots](#-screenshots)
- [Repository Contents](#-repository-contents)
- [Meet the Team](#-meet-the-team)

## 🌟 Why Study Group Finder?

Ever wanted to study with classmates but had no idea who to ask? 🤔
Students in the same course often have no organized way to find each other. Groups form informally, places are unclear, membership is not controlled, and teachers cannot see which groups exist.

Study Group Finder brings everyone together in one friendly place:

- 🔎 **Find** groups for your course in seconds
- ✍️ **Propose** your own study or project group
- 🤝 **Join** with one click and let your teacher approve
- 👀 **Stay organized**: teachers see every group in their courses

## 🎬 Try It Live

| 🧑‍🎓 Student | 👨‍🏫 Teacher | 🛡️ Super Admin |
|---|---|---|
| [Open the student portal](https://study-group-finder-f60b2.web.app/) | [Open the teacher portal](https://study-group-finder-f60b2.web.app/teacher.html) | [Open the admin portal](https://study-group-finder-f60b2.web.app/admin.html) |

## 🎥 Project Video

<div align="center">

[![Watch the project video]([https://img.youtube.com/vi/VIDEO_ID/maxresdefault.jpg)](https://www.youtube.com/watch?v=VIDEO_ID](https://youtu.be/l2ucRwncICM))

▶️ **Click the image to watch the full project video (10 minutes)**

</div>

## 🧭 How It Works

1. 📝 **Sign up** with your `@stu.najah.edu` email and verify it
2. 📘 **Request a course** and wait for your Course Admin to approve
3. 💡 **Propose a group** (2 to 12 members) or **search** for an existing one
4. ✅ **Get approved** by the Course Admin and start studying together!

## ✨ Features

- 🔐 University-email sign-up with email verification, password reset, and Google sign-in
- 👩‍🏫 Teacher accounts approved by the Super Admin
- 🏫 Course management: create, edit, activate, and assign 1 to 3 Course Admins
- 📬 Course requests, group proposals, and join requests with an approval flow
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

Cloud Firestore collections: `users`, `profiles`, `courses`, `enrollments`, `groups`, `requests`, `activityLogs`, and `config`.
Group members and Course Admins are stored as lists inside `groups` and `courses`.

## 🧪 Quality and Testing

| 📋 Requirements | 🧪 Test cases | 🎯 Types |
|---|---|---|
| 43 (32 functional, 11 non-functional) | 24 manual cases | 11 normal · 5 edge · 8 negative |

Every functional requirement is linked to a test case in the traceability matrix (see the test workbook below). ✅

## 🏁 Project Milestones

Our project grew step by step. Here is what each milestone contains and where to find it. 🗺️

| # | Milestone | Date | What it is |
|---|---|---|---|
| 1️⃣ | **Milestone 1** | 17 Oct 2026 | Project overview, goals, and description |
| 2️⃣ | **Milestone 2** | 11 Dec 2026 | Requirements package, modeling package, and team contribution |
| 3️⃣ | **Final Milestone** | Dec 2026 | Working prototype, plan, risks, testing, video, and presentation |

### 1️⃣ Milestone 1: Getting Started 🌱

Project overview and goals: the problem, the target users (cybersecurity students and course teachers), and the main scope.
📄 [`milestone1-project-overview.pdf`](docs/milestone-1/milestone1-project-overview.pdf)

### 2️⃣ Milestone 2: Requirements and Modeling 📐

| Part | What is inside | File |
|---|---|---|
| **Part 1: Requirements Package** | Software Requirements Specification (32 functional and 11 non-functional requirements), user stories and backlog, use cases, UI wireframes, and a requirements traceability matrix | [`part1-requirements.docx`](docs/milestone-2/part1-requirements.docx) |
| **Part 2: Modeling Package** | UML diagrams: context diagram, class diagram, and sequence diagram (join a group) | [`part2-modeling.pdf`](docs/milestone-2/part2-modeling.pdf) and the editable [`part2-modeling.drawio`](docs/milestone-2/part2-modeling.drawio) |
| **Part 3: Team Contribution** | Who did what in the team | [`part3-team-contribution.pdf`](docs/milestone-2/part3-team-contribution.pdf) |
| **Full package** | All parts of Milestone 2 in one PDF | [`milestone2-full.pdf`](docs/milestone-2/milestone2-full.pdf) |

### 3️⃣ Final Milestone: Plan, Quality, and Video 🎉

| Deliverable | What is inside | File |
|---|---|---|
| **Project package** | Project plan, roles and responsibilities, and a risk register with 10 risks | [`final-project-document.docx`](docs/final/final-project-document.docx) |
| **Test workbook** | Test plan, 24 test cases (normal, edge, negative), schedule, and traceability matrix | [`Study_Group_Finder_Test_Workbook_Enhanced.xlsx`](tests/Study_Group_Finder_Test_Workbook_Enhanced.xlsx) |
| **Final presentation** | Slides on the problem, idea, requirements, design, implementation, testing, and lessons learned | [`final-presentation.pptx`](docs/final/final-presentation.pptx) |
| **Project video** | A 10-minute video presenting the project, its design, testing, and results | [Watch the video](https://www.youtube.com/watch?v=VIDEO_ID) |
| **Working prototype** | Three portals: student, teacher, and admin | [Open the app](https://study-group-finder-f60b2.web.app/) |

## 📸 Screenshots

<img width="1280" height="589" alt="Screenshot 1" src="https://github.com/user-attachments/assets/71810729-b82b-4cd7-bbc8-b6cd5a99fdd9" />

<img width="1280" height="594" alt="Screenshot 2" src="https://github.com/user-attachments/assets/56b8b21e-3085-43ac-ac62-63917cbc1a1c" />

<img width="1280" height="587" alt="Screenshot 3" src="https://github.com/user-attachments/assets/af7af3d7-d3da-49bf-9903-583a0b7f4287" />

## 📁 Repository Contents

```
study-group-finder/
├── 📄 README.md
├── 💻 index.html           (student portal)
├── 💻 teacher.html         (teacher portal)
├── 💻 admin.html           (super admin portal)
├── 🎨 style.css
├── ⚙️ script.js
├── 🌗 theme.js
├── 🔥 firebase-config.js
├── 📂 docs/
│   ├── 📂 milestone-1/     (project overview)
│   ├── 📂 milestone-2/     (part 1, part 2, part 3, full package)
│   └── 📂 final/           (project document, presentation)
└── 📂 tests/               (test workbook)
```

## 👨‍💻 Meet the Team

**Team Study Connect** 🤝

| 😎 Name | 🆔 ID | 💪 Focus |
|---|---|---|
| **Isam Saed Muwahid** | 12505049 | Implementation, planning, and risk management |
| **Omar Haitham Yassen** | 12429101 | Requirements, modeling, and testing |

🎓 Software Engineering project at An-Najah National University, supervised by **Dr. Khitam Qadri** (December 2026).

---

<div align="center">

Made with ❤️, ☕, and lots of late-night Discord calls.

⭐ If you like the project, give it a star!

</div>
