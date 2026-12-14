import { loadFromStorage, saveToStorage } from "../utils/storage";

// ============================================================================
// 1. FIXED LOGGED-IN TEACHER INFORMATION
// One Teacher -> One Subject -> Multiple Classes -> Multiple Students
// ============================================================================
export const teacherProfile = {
  name: "Dr. Ananya Sharma",
  title: "Associate Professor",
  department: "Computer Science & Engineering",
  subject: "Data Structures",
  subjectCode: "CS-301",
  classes: ["CSE-A", "CSE-B", "CSE-C", "CSE-D"],
  email: "ananya.sharma@unisphere.edu",
  cabin: "Faculty Block B, Room 304",
  officeHours: "Mon-Thu 03:00 PM - 05:00 PM",
  semester: "Semester III • Academic Year 2026"
};

export function getTeacherProfile(user) {
  if (user && user.name) {
    return {
      ...teacherProfile,
      name: user.name,
      email: user.email || teacherProfile.email,
      department: user.department || teacherProfile.department
    };
  }
  return teacherProfile;
}

export function updateTeacherProfile(user) {
  if (user && user.name) {
    teacherProfile.name = user.name;
    if (user.email) teacherProfile.email = user.email;
    if (user.department) teacherProfile.department = user.department;
  }
}

export const classesList = ["CSE-A", "CSE-B", "CSE-C", "CSE-D"];

// ============================================================================
// 2. 18 CONDUCTED LECTURES WITH REAL DATA STRUCTURES SYLLABUS TOPICS
// ============================================================================
export const syllabusLectures = [
  { id: 1, date: "2026-09-01", topic: "Introduction to Data Structures & Space-Time Complexity" },
  { id: 2, date: "2026-09-03", topic: "Asymptotic Notations (Big-O, Omega, and Theta)" },
  { id: 3, date: "2026-09-05", topic: "Arrays & Multi-Dimensional Matrix Addressing" },
  { id: 4, date: "2026-09-08", topic: "Singly Linked List: Insertion, Deletion & Traversal" },
  { id: 5, date: "2026-09-10", topic: "Doubly Linked Lists & Circular Linked Lists" },
  { id: 6, date: "2026-09-12", topic: "Stack ADT: Implementation using Arrays & Lists" },
  { id: 7, date: "2026-09-15", topic: "Applications of Stacks: Infix to Postfix Conversion" },
  { id: 8, date: "2026-09-17", topic: "Queue ADT: Linear & Circular Queue Implementation" },
  { id: 9, date: "2026-09-19", topic: "Priority Queues & Double-Ended Queues (Deque)" },
  { id: 10, date: "2026-09-22", topic: "Binary Trees: Terminology, Properties & Storage" },
  { id: 11, date: "2026-09-24", topic: "Binary Tree Traversals (Inorder, Preorder, Postorder)" },
  { id: 12, date: "2026-09-26", topic: "Binary Search Trees (BST): Search, Insert & Delete" },
  { id: 13, date: "2026-09-29", topic: "AVL Trees: Balance Factors & Self-Balancing Rotations" },
  { id: 14, date: "2026-10-01", topic: "Graph Representations: Adjacency Matrix & Lists" },
  { id: 15, date: "2026-10-03", topic: "Graph Traversals: Breadth First Search (BFS) & DFS" },
  { id: 16, date: "2026-10-06", topic: "Minimum Spanning Trees (Prim's & Kruskal's Algorithms)" },
  { id: 17, date: "2026-10-08", topic: "Shortest Path Algorithms: Dijkstra's Algorithm" },
  { id: 18, date: "2026-10-10", topic: "Hashing Techniques & Collision Resolution Strategies" }
];

// ============================================================================
// 3. COMPLETE STUDENT DATASET (80 Students across 4 Classes)
// Viva-friendly simple object structure requested:
// { rollNo, name, className, attendance: { present, total }, marks: { internal, midTerm, endTerm } }
// ============================================================================
export const initialStudents = [
  // ----------------------------------------------------
  // SECTION: CSE-A (20 Students, Roll 101 - 120)
  // ----------------------------------------------------
  {
    id: 101,
    rollNo: 101,
    name: "Aarav Sharma",
    className: "CSE-A",
    attendance: { present: 16, total: 18 },
    marks: { internal: 24, midTerm: 22, endTerm: 37 }
  },
  {
    id: 102,
    rollNo: 102,
    name: "Riya Gupta",
    className: "CSE-A",
    attendance: { present: 17, total: 18 },
    marks: { internal: 27, midTerm: 24, endTerm: 40 }
  },
  {
    id: 103,
    rollNo: 103,
    name: "Arjun Verma",
    className: "CSE-A",
    attendance: { present: 13, total: 18 },
    marks: { internal: 18, midTerm: 19, endTerm: 36 }
  },
  {
    id: 104,
    rollNo: 104,
    name: "Ananya Kapoor",
    className: "CSE-A",
    attendance: { present: 15, total: 18 },
    marks: { internal: 22, midTerm: 20, endTerm: 35 }
  },
  {
    id: 105,
    rollNo: 105,
    name: "Rohan Mehta",
    className: "CSE-A",
    attendance: { present: 18, total: 18 },
    marks: { internal: 26, midTerm: 25, endTerm: 38 }
  },
  {
    id: 106,
    rollNo: 106,
    name: "Sneha Patel",
    className: "CSE-A",
    attendance: { present: 16, total: 18 },
    marks: { internal: 21, midTerm: 23, endTerm: 40 }
  },
  {
    id: 107,
    rollNo: 107,
    name: "Vikramaditya Rao",
    className: "CSE-A",
    attendance: { present: 14, total: 18 },
    marks: { internal: 20, midTerm: 21, endTerm: 38 }
  },
  {
    id: 108,
    rollNo: 108,
    name: "Ishaan Joshi",
    className: "CSE-A",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 23, endTerm: 36 }
  },
  {
    id: 109,
    rollNo: 109,
    name: "Kavya Iyer",
    className: "CSE-A",
    attendance: { present: 18, total: 18 },
    marks: { internal: 28, midTerm: 26, endTerm: 39 }
  },
  {
    id: 110,
    rollNo: 110,
    name: "Devansh Singhania",
    className: "CSE-A",
    attendance: { present: 12, total: 18 }, // Shortage (66.7%)
    marks: { internal: 14, midTerm: 15, endTerm: 28 }
  },
  {
    id: 111,
    rollNo: 111,
    name: "Priya Nair",
    className: "CSE-A",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 22, endTerm: 39 }
  },
  {
    id: 112,
    rollNo: 112,
    name: "Aditya Kulkarni",
    className: "CSE-A",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 21, endTerm: 37 }
  },
  {
    id: 113,
    rollNo: 113,
    name: "Tanvi Deshmukh",
    className: "CSE-A",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 37 }
  },
  {
    id: 114,
    rollNo: 114,
    name: "Harsh Vardhan",
    className: "CSE-A",
    attendance: { present: 13, total: 18 }, // Shortage (72.2%)
    marks: { internal: 17, midTerm: 18, endTerm: 31 }
  },
  {
    id: 115,
    rollNo: 115,
    name: "Pooja Choudhary",
    className: "CSE-A",
    attendance: { present: 16, total: 18 },
    marks: { internal: 22, midTerm: 21, endTerm: 40 }
  },
  {
    id: 116,
    rollNo: 116,
    name: "Kabir Malhotra",
    className: "CSE-A",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 20, endTerm: 38 }
  },
  {
    id: 117,
    rollNo: 117,
    name: "Meera Nambiar",
    className: "CSE-A",
    attendance: { present: 18, total: 18 },
    marks: { internal: 27, midTerm: 25, endTerm: 38 }
  },
  {
    id: 118,
    rollNo: 118,
    name: "Ayush Saxena",
    className: "CSE-A",
    attendance: { present: 16, total: 18 },
    marks: { internal: 24, midTerm: 22, endTerm: 35 }
  },
  {
    id: 119,
    rollNo: 119,
    name: "Neha Tiwari",
    className: "CSE-A",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 24, endTerm: 36 }
  },
  {
    id: 120,
    rollNo: 120,
    name: "Siddharth Sen",
    className: "CSE-A",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 21, endTerm: 39 }
  },

  // ----------------------------------------------------
  // SECTION: CSE-B (20 Students, Roll 201 - 220)
  // ----------------------------------------------------
  {
    id: 201,
    rollNo: 201,
    name: "Manish Agarwal",
    className: "CSE-B",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 21, endTerm: 40 }
  },
  {
    id: 202,
    rollNo: 202,
    name: "Deepika Padukone",
    className: "CSE-B",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 38 }
  },
  {
    id: 203,
    rollNo: 203,
    name: "Rahul Bhatt",
    className: "CSE-B",
    attendance: { present: 12, total: 18 }, // Shortage (66.7%)
    marks: { internal: 11, midTerm: 12, endTerm: 21 } // Support needed
  },
  {
    id: 204,
    rollNo: 204,
    name: "Simran Kaur",
    className: "CSE-B",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 20, endTerm: 38 }
  },
  {
    id: 205,
    rollNo: 205,
    name: "Varun Dhawan",
    className: "CSE-B",
    attendance: { present: 14, total: 18 },
    marks: { internal: 19, midTerm: 18, endTerm: 35 }
  },
  {
    id: 206,
    rollNo: 206,
    name: "Divya Reddy",
    className: "CSE-B",
    attendance: { present: 18, total: 18 },
    marks: { internal: 28, midTerm: 25, endTerm: 39 }
  },
  {
    id: 207,
    rollNo: 207,
    name: "Karan Johar",
    className: "CSE-B",
    attendance: { present: 13, total: 18 }, // Shortage (72.2%)
    marks: { internal: 16, midTerm: 17, endTerm: 30 }
  },
  {
    id: 208,
    rollNo: 208,
    name: "Pallavi Ghosh",
    className: "CSE-B",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 23, endTerm: 35 }
  },
  {
    id: 209,
    rollNo: 209,
    name: "Nikhil Menon",
    className: "CSE-B",
    attendance: { present: 16, total: 18 },
    marks: { internal: 22, midTerm: 22, endTerm: 39 }
  },
  {
    id: 210,
    rollNo: 210,
    name: "Aparna Sundaram",
    className: "CSE-B",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 37 }
  },
  {
    id: 211,
    rollNo: 211,
    name: "Gaurav Pandey",
    className: "CSE-B",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 19, endTerm: 37 }
  },
  {
    id: 212,
    rollNo: 212,
    name: "Shreya Chawla",
    className: "CSE-B",
    attendance: { present: 16, total: 18 },
    marks: { internal: 24, midTerm: 22, endTerm: 35 }
  },
  {
    id: 213,
    rollNo: 213,
    name: "Prateek Rawat",
    className: "CSE-B",
    attendance: { present: 14, total: 18 },
    marks: { internal: 18, midTerm: 18, endTerm: 34 }
  },
  {
    id: 214,
    rollNo: 214,
    name: "Anusha Hegde",
    className: "CSE-B",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 23, endTerm: 36 }
  },
  {
    id: 215,
    rollNo: 215,
    name: "Yash Chopra",
    className: "CSE-B",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 20, endTerm: 38 }
  },
  {
    id: 216,
    rollNo: 216,
    name: "Bhavna Mishra",
    className: "CSE-B",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 22, endTerm: 40 }
  },
  {
    id: 217,
    rollNo: 217,
    name: "Rishi Trivedi",
    className: "CSE-B",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 21, endTerm: 36 }
  },
  {
    id: 218,
    rollNo: 218,
    name: "Komal Swaminathan",
    className: "CSE-B",
    attendance: { present: 18, total: 18 },
    marks: { internal: 27, midTerm: 25, endTerm: 38 }
  },
  {
    id: 219,
    rollNo: 219,
    name: "Ashwin Pillai",
    className: "CSE-B",
    attendance: { present: 14, total: 18 },
    marks: { internal: 19, midTerm: 19, endTerm: 35 }
  },
  {
    id: 220,
    rollNo: 220,
    name: "Isha Singhal",
    className: "CSE-B",
    attendance: { present: 16, total: 18 },
    marks: { internal: 22, midTerm: 21, endTerm: 39 }
  },

  // ----------------------------------------------------
  // SECTION: CSE-C (20 Students, Roll 301 - 320)
  // ----------------------------------------------------
  {
    id: 301,
    rollNo: 301,
    name: "Akash Singhal",
    className: "CSE-C",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 37 }
  },
  {
    id: 302,
    rollNo: 302,
    name: "Trisha Mukherjee",
    className: "CSE-C",
    attendance: { present: 18, total: 18 },
    marks: { internal: 29, midTerm: 26, endTerm: 40 }
  },
  {
    id: 303,
    rollNo: 303,
    name: "Dhruv Saxena",
    className: "CSE-C",
    attendance: { present: 16, total: 18 },
    marks: { internal: 22, midTerm: 21, endTerm: 39 }
  },
  {
    id: 304,
    rollNo: 304,
    name: "Nandini Rathi",
    className: "CSE-C",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 24, endTerm: 36 }
  },
  {
    id: 305,
    rollNo: 305,
    name: "Abhishek Jain",
    className: "CSE-C",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 22, endTerm: 40 }
  },
  {
    id: 306,
    rollNo: 306,
    name: "Kritika Soni",
    className: "CSE-C",
    attendance: { present: 18, total: 18 },
    marks: { internal: 28, midTerm: 25, endTerm: 39 }
  },
  {
    id: 307,
    rollNo: 307,
    name: "Samir Kothari",
    className: "CSE-C",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 20, endTerm: 37 }
  },
  {
    id: 308,
    rollNo: 308,
    name: "Garima Kaushik",
    className: "CSE-C",
    attendance: { present: 17, total: 18 },
    marks: { internal: 24, midTerm: 23, endTerm: 35 }
  },
  {
    id: 309,
    rollNo: 309,
    name: "Chirag Bhattacharya",
    className: "CSE-C",
    attendance: { present: 12, total: 18 }, // Shortage (66.7%)
    marks: { internal: 15, midTerm: 16, endTerm: 29 }
  },
  {
    id: 310,
    rollNo: 310,
    name: "Payal Goswami",
    className: "CSE-C",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 22, endTerm: 39 }
  },
  {
    id: 311,
    rollNo: 311,
    name: "Vikas Bishnoi",
    className: "CSE-C",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 23, endTerm: 36 }
  },
  {
    id: 312,
    rollNo: 312,
    name: "Swati Narang",
    className: "CSE-C",
    attendance: { present: 18, total: 18 },
    marks: { internal: 27, midTerm: 25, endTerm: 38 }
  },
  {
    id: 313,
    rollNo: 313,
    name: "Tarun Bajaj",
    className: "CSE-C",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 20, endTerm: 38 }
  },
  {
    id: 314,
    rollNo: 314,
    name: "Monika Rathore",
    className: "CSE-C",
    attendance: { present: 16, total: 18 },
    marks: { internal: 22, midTerm: 21, endTerm: 40 }
  },
  {
    id: 315,
    rollNo: 315,
    name: "Lalit Mohan",
    className: "CSE-C",
    attendance: { present: 17, total: 18 },
    marks: { internal: 24, midTerm: 23, endTerm: 35 }
  },
  {
    id: 316,
    rollNo: 316,
    name: "Rachna Vohra",
    className: "CSE-C",
    attendance: { present: 18, total: 18 },
    marks: { internal: 28, midTerm: 26, endTerm: 39 }
  },
  {
    id: 317,
    rollNo: 317,
    name: "Saurabh Goyal",
    className: "CSE-C",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 22, endTerm: 39 }
  },
  {
    id: 318,
    rollNo: 318,
    name: "Pallavi Bhasin",
    className: "CSE-C",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 37 }
  },
  {
    id: 319,
    rollNo: 319,
    name: "Kunal Somani",
    className: "CSE-C",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 21, endTerm: 37 }
  },
  {
    id: 320,
    rollNo: 320,
    name: "Ekta Chhabra",
    className: "CSE-C",
    attendance: { present: 18, total: 18 },
    marks: { internal: 29, midTerm: 26, endTerm: 40 }
  },

  // ----------------------------------------------------
  // SECTION: CSE-D (20 Students, Roll 401 - 420)
  // ----------------------------------------------------
  {
    id: 401,
    rollNo: 401,
    name: "Deepak Yadav",
    className: "CSE-D",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 20, endTerm: 37 }
  },
  {
    id: 402,
    rollNo: 402,
    name: "Pooja Hegde",
    className: "CSE-D",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 22, endTerm: 39 }
  },
  {
    id: 403,
    rollNo: 403,
    name: "Sanjay Singhal",
    className: "CSE-D",
    attendance: { present: 11, total: 18 }, // Shortage (61.1%)
    marks: { internal: 12, midTerm: 14, endTerm: 22 } // Support needed
  },
  {
    id: 404,
    rollNo: 404,
    name: "Preeti Mahajan",
    className: "CSE-D",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 23, endTerm: 36 }
  },
  {
    id: 405,
    rollNo: 405,
    name: "Manav Sood",
    className: "CSE-D",
    attendance: { present: 14, total: 18 },
    marks: { internal: 19, midTerm: 18, endTerm: 34 }
  },
  {
    id: 406,
    rollNo: 406,
    name: "Natasha Roy",
    className: "CSE-D",
    attendance: { present: 16, total: 18 },
    marks: { internal: 22, midTerm: 21, endTerm: 38 }
  },
  {
    id: 407,
    rollNo: 407,
    name: "Girish Kulkarni",
    className: "CSE-D",
    attendance: { present: 13, total: 18 }, // Shortage (72.2%)
    marks: { internal: 16, midTerm: 17, endTerm: 31 }
  },
  {
    id: 408,
    rollNo: 408,
    name: "Lavanya Murthy",
    className: "CSE-D",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 37 }
  },
  {
    id: 409,
    rollNo: 409,
    name: "Bhavesh Parmar",
    className: "CSE-D",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 19, endTerm: 36 }
  },
  {
    id: 410,
    rollNo: 410,
    name: "Smriti Irani",
    className: "CSE-D",
    attendance: { present: 16, total: 18 },
    marks: { internal: 24, midTerm: 22, endTerm: 40 }
  },
  {
    id: 411,
    rollNo: 411,
    name: "Mayank Dixit",
    className: "CSE-D",
    attendance: { present: 14, total: 18 },
    marks: { internal: 18, midTerm: 18, endTerm: 33 }
  },
  {
    id: 412,
    rollNo: 412,
    name: "Ritu Chandra",
    className: "CSE-D",
    attendance: { present: 17, total: 18 },
    marks: { internal: 25, midTerm: 23, endTerm: 35 }
  },
  {
    id: 413,
    rollNo: 413,
    name: "Omkar Salunkhe",
    className: "CSE-D",
    attendance: { present: 15, total: 18 },
    marks: { internal: 21, midTerm: 20, endTerm: 37 }
  },
  {
    id: 414,
    rollNo: 414,
    name: "Anjali Sehgal",
    className: "CSE-D",
    attendance: { present: 16, total: 18 },
    marks: { internal: 23, midTerm: 21, endTerm: 39 }
  },
  {
    id: 415,
    rollNo: 415,
    name: "Tanmay Deshmukh",
    className: "CSE-D",
    attendance: { present: 15, total: 18 },
    marks: { internal: 20, midTerm: 20, endTerm: 36 }
  },
  {
    id: 416,
    rollNo: 416,
    name: "Vidya Balan",
    className: "CSE-D",
    attendance: { present: 18, total: 18 },
    marks: { internal: 27, midTerm: 25, endTerm: 38 }
  },
  {
    id: 417,
    rollNo: 417,
    name: "Kishore Kumar",
    className: "CSE-D",
    attendance: { present: 13, total: 18 }, // Shortage (72.2%)
    marks: { internal: 15, midTerm: 16, endTerm: 30 }
  },
  {
    id: 418,
    rollNo: 418,
    name: "Sunidhi Chauhan",
    className: "CSE-D",
    attendance: { present: 16, total: 18 },
    marks: { internal: 24, midTerm: 22, endTerm: 40 }
  },
  {
    id: 419,
    rollNo: 419,
    name: "Hemant Bisht",
    className: "CSE-D",
    attendance: { present: 14, total: 18 },
    marks: { internal: 19, midTerm: 19, endTerm: 35 }
  },
  {
    id: 420,
    rollNo: 420,
    name: "Charu Lata",
    className: "CSE-D",
    attendance: { present: 17, total: 18 },
    marks: { internal: 26, midTerm: 24, endTerm: 36 }
  }
];

// ============================================================================
// 4. STANDARDIZED GRADING, PASS/FAIL, REMEDIAL & VALIDATION RULES
// Single source of truth used across every Academic Performance view
// ============================================================================

export const MARKS_LIMITS = {
  internal: 30,
  midTerm: 30,
  endTerm: 40,
  total: 100
};

export const PASS_MARKS = 50;
export const REMEDIAL_THRESHOLD = 50;
export const FIRST_CLASS_CUTOFF = 75;
export const DISTINCTION_CUTOFF = 85;

export const GRADE_THRESHOLDS = [
  { grade: "A+", min: 90, max: 100, label: "Outstanding (90 - 100 Marks)", color: "fill-indigo", pillClass: "grade-a-plus" },
  { grade: "A", min: 80, max: 89, label: "Excellent (80 - 89 Marks)", color: "fill-emerald", pillClass: "grade-a" },
  { grade: "B", min: 70, max: 79, label: "Good (70 - 79 Marks)", color: "fill-teal", pillClass: "grade-b" },
  { grade: "C", min: 60, max: 69, label: "Satisfactory (60 - 69 Marks)", color: "fill-amber", pillClass: "grade-c" },
  { grade: "D", min: 50, max: 59, label: "Pass (50 - 59 Marks)", color: "fill-orange", pillClass: "grade-d" },
  { grade: "F", min: 0, max: 49, label: "Fail / Remedial (< 50 Marks)", color: "fill-rose", pillClass: "grade-f" }
];

/**
 * Validate a single mark component against [0, max] integer bounds.
 */
export function validateMarkField(rawValue, max, label) {
  if (rawValue === null || rawValue === undefined) {
    return { valid: false, value: null, error: `${label} marks are required.` };
  }

  const trimmed = String(rawValue).trim();
  if (trimmed === "") {
    return { valid: false, value: null, error: `${label} marks cannot be empty.` };
  }

  // Reject non-standard numeric formats like "1e2", "+25", "25."
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { valid: false, value: null, error: `Enter a valid number for ${label} (0 to ${max}).` };
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    return { valid: false, value: null, error: `Enter a valid numeric value for ${label}.` };
  }

  if (num < 0) {
    return { valid: false, value: null, error: `${label} cannot be negative (minimum 0).` };
  }

  if (!Number.isInteger(num)) {
    return { valid: false, value: null, error: `${label} must be a whole number between 0 and ${max}.` };
  }

  if (num > max) {
    return { valid: false, value: null, error: `${label} cannot exceed maximum ${max} marks.` };
  }

  return { valid: true, value: num, error: "" };
}

/**
 * Validate all mark components together before saving.
 */
export function validateStudentMarks(marksInput) {
  const internalCheck = validateMarkField(marksInput?.internal, MARKS_LIMITS.internal, "Internal Assessment");
  const midTermCheck = validateMarkField(marksInput?.midTerm, MARKS_LIMITS.midTerm, "Mid-Term");
  const endTermCheck = validateMarkField(marksInput?.endTerm, MARKS_LIMITS.endTerm, "End-Term");

  const errors = {};
  if (!internalCheck.valid) errors.internal = internalCheck.error;
  if (!midTermCheck.valid) errors.midTerm = midTermCheck.error;
  if (!endTermCheck.valid) errors.endTerm = endTermCheck.error;

  const isValid = internalCheck.valid && midTermCheck.valid && endTermCheck.valid;
  const parsed = isValid
    ? {
        internal: internalCheck.value,
        midTerm: midTermCheck.value,
        endTerm: endTermCheck.value
      }
    : null;

  const total = parsed ? calculateTotalMarks(parsed) : null;
  if (isValid && (total < 0 || total > MARKS_LIMITS.total)) {
    errors.total = `Total marks must be between 0 and ${MARKS_LIMITS.total}.`;
    return { isValid: false, errors, parsed: null };
  }

  return { isValid, errors, parsed };
}

/**
 * Attendance % = (Present Classes / Total Classes) * 100
 */
export function calculateAttendancePercentage(present, total) {
  if (!total || total === 0) return 0;
  return Number(((present / total) * 100).toFixed(1));
}

/**
 * Total Marks = Internal (0-30) + Mid-Term (0-30) + End-Term (0-40)
 */
export function calculateTotalMarks(marks) {
  if (!marks) return 0;
  const internal = Number(marks.internal) || 0;
  const midTerm = Number(marks.midTerm) || 0;
  const endTerm = Number(marks.endTerm) || 0;
  return internal + midTerm + endTerm;
}

/**
 * Grade mapping based on standardized university criteria:
 * >= 90: A+
 * 80 - 89: A
 * 70 - 79: B
 * 60 - 69: C
 * 50 - 59: D (Minimum Pass)
 * < 50: F (Fail / Remedial Support)
 */
export function calculateGrade(total) {
  const score = Number(total);
  if (!Number.isFinite(score)) return "F";
  for (const tier of GRADE_THRESHOLDS) {
    if (score >= tier.min) return tier.grade;
  }
  return "F";
}

export function isPassingMarks(total) {
  return Number(total) >= PASS_MARKS;
}

export function isRemedialMarks(total) {
  return Number(total) < REMEDIAL_THRESHOLD;
}

export function getGradePillClass(grade) {
  const found = GRADE_THRESHOLDS.find((t) => t.grade === grade);
  return found ? found.pillClass : "grade-f";
}

export function getAcademicStanding(total) {
  const score = Number(total);
  if (score >= DISTINCTION_CUTOFF) {
    return { label: "Distinction", badgeClass: "tchr-badge-safe perf-safe", isRemedial: false };
  }
  if (score >= FIRST_CLASS_CUTOFF) {
    return { label: "First Class", badgeClass: "tchr-badge-safe", isRemedial: false };
  }
  if (score >= PASS_MARKS) {
    return { label: "Pass", badgeClass: "tchr-pill-warn", isRemedial: false };
  }
  return { label: "Fail / Remedial", badgeClass: "tchr-badge-danger", isRemedial: true };
}

/**
 * Filter students belonging to a specific class section
 */
export function getStudentsByClass(students, className) {
  return students.filter((student) => student.className === className);
}

/**
 * Summary metrics for a class section (Attendance & Performance)
 */
export function getClassMetrics(students, className) {
  const classStudents = getStudentsByClass(students, className);
  const totalStudents = classStudents.length;

  if (totalStudents === 0) {
    return {
      className,
      totalStudents: 0,
      lecturesHeld: 18,
      avgAttendance: 0,
      shortageCount: 0,
      avgMarks: 0,
      highestMarks: 0,
      lowestMarks: 0,
      passCount: 0,
      remedialCount: 0
    };
  }

  // Attendance metrics
  const totalAttended = classStudents.reduce((sum, s) => sum + (s.attendance?.present || 0), 0);
  const totalPossible = classStudents.reduce((sum, s) => sum + (s.attendance?.total || 0), 0);
  const avgAttendance = totalPossible > 0 ? Number(((totalAttended / totalPossible) * 100).toFixed(1)) : 0;

  const shortageCount = classStudents.filter((s) => {
    const pct = calculateAttendancePercentage(s.attendance?.present || 0, s.attendance?.total || 0);
    return pct < 75;
  }).length;

  // Marks metrics
  const marksList = classStudents.map((s) => calculateTotalMarks(s.marks));
  const totalMarksSum = marksList.reduce((sum, m) => sum + m, 0);
  const avgMarks = Number((totalMarksSum / totalStudents).toFixed(1));
  const highestMarks = Math.max(...marksList);
  const lowestMarks = Math.min(...marksList);
  const passCount = marksList.filter((m) => isPassingMarks(m)).length;
  const remedialCount = marksList.filter((m) => isRemedialMarks(m)).length;

  return {
    className,
    totalStudents,
    lecturesHeld: 18,
    avgAttendance,
    shortageCount,
    avgMarks,
    highestMarks,
    lowestMarks,
    passCount,
    remedialCount
  };
}

/**
 * Overall summary metrics across all 4 classes for Dr. Ananya Sharma
 */
export function getTeacherDashboardStats(students) {
  const totalStudents = students.length;
  const totalClasses = classesList.length;
  const lecturesPerClass = 18;
  const totalLecturesConducted = totalClasses * lecturesPerClass;

  if (totalStudents === 0) {
    return {
      teacher: teacherProfile,
      totalClasses,
      totalStudents: 0,
      lecturesPerClass,
      totalLecturesConducted,
      overallAvgAttendance: 0,
      shortageCount: 0,
      studentsBelow75: [],
      overallAvgMarks: 0,
      overallHighest: 0,
      overallLowest: 0,
      totalPassed: 0,
      needingImprovement: 0,
      topStudent: null
    };
  }

  // Cumulative Attendance
  const totalAttended = students.reduce((sum, s) => sum + (s.attendance?.present || 0), 0);
  const totalPossible = students.reduce((sum, s) => sum + (s.attendance?.total || 0), 0);
  const overallAvgAttendance = totalPossible > 0 ? Number(((totalAttended / totalPossible) * 100).toFixed(1)) : 0;

  const studentsBelow75 = students.filter((s) => {
    const pct = calculateAttendancePercentage(s.attendance?.present || 0, s.attendance?.total || 0);
    return pct < 75;
  });

  // Cumulative Marks
  const rankedStudents = students.map((s) => ({
    student: s,
    total: calculateTotalMarks(s.marks)
  }));
  const allMarks = rankedStudents.map((r) => r.total);
  const overallAvgMarks = Number((allMarks.reduce((a, b) => a + b, 0) / totalStudents).toFixed(1));
  const overallHighest = Math.max(...allMarks);
  const overallLowest = Math.min(...allMarks);
  const totalPassed = allMarks.filter((m) => isPassingMarks(m)).length;
  const needingImprovement = allMarks.filter((m) => isRemedialMarks(m)).length;
  const topEntry = rankedStudents.reduce((best, curr) => (curr.total > best.total ? curr : best), rankedStudents[0]);

  return {
    teacher: teacherProfile,
    totalClasses,
    totalStudents,
    lecturesPerClass,
    totalLecturesConducted,
    overallAvgAttendance,
    shortageCount: studentsBelow75.length,
    studentsBelow75,
    overallAvgMarks,
    overallHighest,
    overallLowest,
    totalPassed,
    needingImprovement,
    topStudent: topEntry ? { ...topEntry.student, total: topEntry.total, grade: calculateGrade(topEntry.total) } : null
  };
}

// ============================================================================
// 5. LOCAL STORAGE SYNCHRONIZATION HELPERS
// Ensures updates made during teacher viva demonstration persist reliably
// ============================================================================
const STORAGE_KEY_STUDENTS = "unisphere_teacher_students_v2";

function clampStoredMark(val, max) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.min(max, Math.max(0, Math.round(num)));
}

function sanitizeStoredStudents(students) {
  if (!Array.isArray(students)) return initialStudents;
  return students.map((s) => ({
    ...s,
    marks: {
      internal: clampStoredMark(s?.marks?.internal, MARKS_LIMITS.internal),
      midTerm: clampStoredMark(s?.marks?.midTerm, MARKS_LIMITS.midTerm),
      endTerm: clampStoredMark(s?.marks?.endTerm, MARKS_LIMITS.endTerm)
    }
  }));
}

export function loadStoredStudents() {
  const loaded = loadFromStorage(STORAGE_KEY_STUDENTS, initialStudents);
  return sanitizeStoredStudents(loaded);
}

export function saveStoredStudents(students) {
  const sanitized = sanitizeStoredStudents(students);
  saveToStorage(STORAGE_KEY_STUDENTS, sanitized);
  try {
    window.dispatchEvent(new Event("storage"));
  } catch (err) {
    console.error("Storage event error:", err);
  }
}
// ============================================================================
// 6. CLASS ROLL CALL SESSION STORAGE
// Saves attendance by class and date.
// Supports creating and updating attendance sessions.
// ============================================================================

const STORAGE_KEY_ROLL_CALL = "unisphere_teacher_roll_call_sessions_v1";

/**
 * Generates a unique key for a class and attendance date.
 * Example: CSE-A::2026-12-14
 */
export function getRollCallSessionKey(className, date) {
  if (!className || !date) return "";
  return `${String(className).trim()}::${String(date).trim()}`;
}

/**
 * Loads all saved roll call sessions from localStorage.
 */
export function loadRollCallSessions() {
  try {
    const sessions = loadFromStorage(STORAGE_KEY_ROLL_CALL, {});

    if (!sessions || typeof sessions !== "object" || Array.isArray(sessions)) {
      return {};
    }

    return sessions;
  } catch (error) {
    console.error("Failed to load roll call sessions:", error);
    return {};
  }
}

/**
 * Saves attendance for a particular class and date.
 *
 * If the same class/date already exists, it updates that session
 * instead of creating a duplicate.
 *
 * Returns:
 * {
 *   ok,
 *   students,
 *   sessions,
 *   session,
 *   isUpdate
 * }
 */
export function saveClassRollCallSession(
  students,
  className,
  date,
  statusByStudentId
) {
  try {
    if (!Array.isArray(students)) {
      return {
        ok: false,
        error: "Invalid student records."
      };
    }

    if (!className || !date) {
      return {
        ok: false,
        error: "Class and attendance date are required."
      };
    }

    if (
      !statusByStudentId ||
      typeof statusByStudentId !== "object"
    ) {
      return {
        ok: false,
        error: "Invalid attendance status records."
      };
    }

    const sessionKey = getRollCallSessionKey(className, date);

    const sessions = loadRollCallSessions();

    const previousSession = sessions[sessionKey] || null;

    const classStudents = students.filter(
      (student) => student.className === className
    );

    if (classStudents.length === 0) {
      return {
        ok: false,
        error: `No students found in ${className}.`
      };
    }

    const records = {};

    let presentCount = 0;
    let absentCount = 0;

    for (const student of classStudents) {
      const studentId = String(student.id);

      const status =
        statusByStudentId[student.id] ??
        statusByStudentId[studentId];

      if (status !== "Present" && status !== "Absent") {
        return {
          ok: false,
          error: `Invalid attendance status for ${student.name}.`
        };
      }

      records[studentId] = status;

      if (status === "Present") {
        presentCount++;
      } else {
        absentCount++;
      }
    }

    const isUpdate = Boolean(previousSession);

    const session = {
      id: sessionKey,
      className,
      date,
      records,
      presentCount,
      absentCount,
      totalStudents: classStudents.length,
      updatedAt: new Date().toISOString(),
      createdAt:
        previousSession?.createdAt || new Date().toISOString()
    };

    // Update saved sessions.
    const updatedSessions = {
      ...sessions,
      [sessionKey]: session
    };

    // Update student attendance counts.
    // Editing an existing session changes its previous contribution
    // instead of counting the same date twice.
    const updatedStudents = students.map((student) => {
      if (student.className !== className) {
        return student;
      }

      const studentId = String(student.id);

      const newStatus = records[studentId];

      const oldStatus = previousSession?.records?.[studentId] || null;

      const attendance = student.attendance || {
        present: 0,
        total: 0
      };

      let present = Number(attendance.present) || 0;
      let total = Number(attendance.total) || 0;

      if (!isUpdate) {
        total += 1;

        if (newStatus === "Present") {
          present += 1;
        }
      } else if (oldStatus !== newStatus) {
        if (oldStatus === "Present") {
          present -= 1;
        }

        if (newStatus === "Present") {
          present += 1;
        }
      }

      present = Math.max(0, Math.min(present, total));

      return {
        ...student,
        attendance: {
          present,
          total
        }
      };
    });

    // Persist session records.
    saveToStorage(STORAGE_KEY_ROLL_CALL, updatedSessions);

    return {
      ok: true,
      students: updatedStudents,
      sessions: updatedSessions,
      session,
      isUpdate
    };
  } catch (error) {
    console.error("Failed to save class roll call:", error);

    return {
      ok: false,
      error: error?.message || "Unable to save attendance session."
    };
  }
}
