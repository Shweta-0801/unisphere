/**
 * Group Study Data for UniSphere Live Study Rooms
 * Includes scheduled public & private study rooms, Jitsi room identifiers,
 * host presence metadata, shared study goals, resources, and discussions.
 */

function offsetMinutesIso(minutesFromNow) {
  return new Date(Date.now() + minutesFromNow * 60 * 1000).toISOString();
}

export const studyRoomsData = [
  {
    id: "room-cs301",
    code: "CS-301",
    jitsiRoomName: "UniSphereStudyCS301TreesDP",
    visibility: "public",
    semester: "Semester 3",
    subject: "Data Structures & Algorithms",
    category: "Data Structures",
    title: "Trees & Dynamic Programming Revision",
    topic: "AVL Rotations, BST & 0/1 Knapsack",
    description:
      "Collaborative review of AVL tree balancing rotations, binary search trees, and 0/1 knapsack recurrence formulas.",
    documentTitle: "Unit 3: AVL Balancing & Knapsack DP Patterns.pdf",
    scheduledStart: offsetMinutesIso(-30),
    scheduledEnd: offsetMinutesIso(90),
    schedule: "Live Session · Started 30m ago",
    host: "Rohan Patel",
    hostId: "seed-rohan-patel",
    hostPresent: true,
    maxMembers: 8,
    membersCount: 3,
    activeStudents: [
      { id: "stu-2", userId: "seed-rohan-patel", name: "Rohan Patel", status: "Host", initials: "RP", color: "#3B302A" },
      { id: "stu-3", userId: "seed-kavya-deshmukh", name: "Kavya Deshmukh", status: "Member", initials: "KD", color: "#8D857D" },
      { id: "stu-4", userId: "seed-tanmay-sen", name: "Tanmay Sen", status: "Member", initials: "TS", color: "#B7A594" }
    ],
    pendingRequests: [],
    approvedUserIds: ["seed-rohan-patel", "seed-kavya-deshmukh", "seed-tanmay-sen"],
    rejectedUserIds: [],
    studyGoals: [
      { id: "goal-301-1", text: "Trace LL, RR, LR, RL rotations on sample AVL trees", completed: true, createdBy: "Rohan Patel" },
      { id: "goal-301-2", text: "Solve 5 0/1 Knapsack DP tabulation problems", completed: false, createdBy: "Kavya Deshmukh" },
      { id: "goal-301-3", text: "Review O(W) space optimization proof", completed: false, createdBy: "Rohan Patel" }
    ],
    sharedResources: [
      {
        id: "res-301-1",
        type: "link",
        title: "VisuAlgo: Interactive AVL & BST Visualizer",
        url: "https://visualgo.net/en/bst",
        sharedBy: "Rohan Patel",
        sharedAt: "2026-04-02T11:30:00.000Z"
      },
      {
        id: "res-301-2",
        type: "note",
        title: "Quick Knapsack Base-Case Reminder",
        content: "Always initialize row 0 and col 0 to 0 in bottom-up dp[N+1][W+1] tables.",
        sharedBy: "Kavya Deshmukh",
        sharedAt: "2026-04-02T12:15:00.000Z"
      }
    ],
    chat: [
      { id: 1, sender: "Kavya Deshmukh", text: "Notice how the recurrence relation handles the base case when items have zero weight.", time: "07:15 PM", avatar: "KD" },
      { id: 2, sender: "Rohan Patel", text: "Yes! That matches Professor Sharma's derivation from Tuesday's lecture.", time: "07:18 PM", avatar: "RP" }
    ],
    documentSections: [
      {
        page: 1,
        title: "Section 3.1: AVL Tree Heights & Rotations",
        text: "An empty tree has height -1. A tree with only root has height 0. For any node, the balance factor BF is calculated as height(left) - height(right).\n\nWhenever |BF| > 1, a rotation is triggered:\n• LL Rotation: Single Right Rotation\n• RR Rotation: Single Left Rotation\n• LR Rotation: Left Rotation on Left Child, then Right Rotation on Root\n• RL Rotation: Right Rotation on Right Child, then Left Rotation on Root",
        insight: "In semester exams, always state the balance factor at each node before performing rotations."
      },
      {
        page: 2,
        title: "Section 3.2: 0/1 Knapsack Recurrence Formula",
        text: "Let dp[i][w] represent the maximum value obtainable using a subset of the first i items with a total weight capacity of w.\n\nCase 1 (Item not included): dp[i][w] = dp[i-1][w]\nCase 2 (Item included if wt[i-1] <= w): dp[i][w] = max(dp[i-1][w], val[i-1] + dp[i-1][w - wt[i-1]])",
        insight: "Remember that in 0/1 knapsack, each item can only be chosen once (unlike unbounded knapsack)."
      },
      {
        page: 3,
        title: "Section 3.3: Tabulation Grid & Backtracking",
        text: "After filling the table in O(N*W) time, we backtrack from dp[N][W] to find the exact subset of items chosen by checking if dp[i][w] != dp[i-1][w]. If different, item i was included.",
        insight: "Space complexity can be optimized from O(N*W) to O(W) using a single 1D rolling array."
      }
    ],
    totalPages: 3,
    defaultPage: 1
  },
  {
    id: "room-cs302",
    code: "CS-302",
    jitsiRoomName: "UniSphereStudyCS302SQLNorm",
    visibility: "public",
    semester: "Semester 4",
    subject: "Database Management Systems",
    category: "DBMS",
    title: "SQL Query Optimization & 3NF Normalization",
    topic: "BCNF Decomposition, SQL Joins & Stored Procedures",
    description:
      "Deep dive into Boyce-Codd Normal Form, functional dependencies, lossless join decomposition, and B+ tree indexing.",
    documentTitle: "Unit 2: Normal Forms & Transaction Schedules.pdf",
    scheduledStart: offsetMinutesIso(-15),
    scheduledEnd: offsetMinutesIso(105),
    schedule: "Live Session · DBMS Sprint",
    host: "Sneha Reddy",
    hostId: "seed-sneha-reddy",
    hostPresent: true,
    maxMembers: 6,
    membersCount: 2,
    activeStudents: [
      { id: "stu-5", userId: "seed-sneha-reddy", name: "Sneha Reddy", status: "Host", initials: "SR", color: "#3B302A" },
      { id: "stu-6", userId: "seed-devansh-mehra", name: "Devansh Mehra", status: "Member", initials: "DM", color: "#8D857D" }
    ],
    pendingRequests: [],
    approvedUserIds: ["seed-sneha-reddy", "seed-devansh-mehra"],
    rejectedUserIds: [],
    studyGoals: [
      { id: "goal-302-1", text: "Complete 10 SQL queries", completed: true, createdBy: "Sneha Reddy" },
      { id: "goal-302-2", text: "Revise normalization (3NF vs BCNF)", completed: false, createdBy: "Sneha Reddy" },
      { id: "goal-302-3", text: "Practice stored procedures", completed: false, createdBy: "Devansh Mehra" }
    ],
    sharedResources: [
      {
        id: "res-302-1",
        type: "link",
        title: "PostgreSQL Window Functions Reference",
        url: "https://www.postgresql.org/docs/current/tutorial-window.html",
        sharedBy: "Sneha Reddy",
        sharedAt: "2026-04-01T15:00:00.000Z"
      }
    ],
    chat: [
      { id: 1, sender: "Sneha Reddy", text: "Let's review BCNF vs 3NF dependency preservation before tomorrow's quiz.", time: "06:45 PM", avatar: "SR" }
    ],
    documentSections: [
      {
        page: 1,
        title: "Section 2.1: Third Normal Form (3NF)",
        text: "A relation schema R is in 3NF if for every functional dependency X -> Y, either:\n1. Y is a prime attribute (part of candidate key), OR\n2. X is a superkey of R.\n\n3NF guarantees both lossless join decomposition and dependency preservation.",
        insight: "Always check whether Y is prime before concluding that a transitive dependency violates 3NF."
      },
      {
        page: 2,
        title: "Section 2.2: Boyce-Codd Normal Form (BCNF)",
        text: "A relation R is in BCNF if for every non-trivial functional dependency X -> Y, X is a superkey of R.\n\nBCNF is strictly stronger than 3NF. However, decomposing into BCNF may not always preserve all functional dependencies.",
        insight: "If dependency preservation is strictly required, the schema is kept in 3NF."
      }
    ],
    totalPages: 2,
    defaultPage: 1
  },
  {
    id: "room-cs303",
    code: "CS-303",
    jitsiRoomName: "UniSphereStudyCS303OSDeadlock",
    visibility: "public",
    semester: "Semester 4",
    subject: "Operating Systems Principles",
    category: "Operating Systems",
    title: "Process Scheduling & Deadlock Avoidance",
    topic: "Round Robin, SJF & Banker's Algorithm",
    description:
      "Comparing Round Robin, Shortest Job First, and Banker's Algorithm safety state checks with numerical examples.",
    documentTitle: "Unit 4: CPU Scheduling & Banker Algorithm.pdf",
    scheduledStart: offsetMinutesIso(-20),
    scheduledEnd: offsetMinutesIso(70),
    schedule: "Live Session · OS Study Circle",
    host: "Ananya Iyer",
    hostId: "seed-ananya-iyer",
    hostPresent: true,
    maxMembers: 4,
    membersCount: 4,
    activeStudents: [
      { id: "stu-7", userId: "seed-ananya-iyer", name: "Ananya Iyer", status: "Host", initials: "AI", color: "#3B302A" },
      { id: "stu-8", userId: "seed-kunal-verma", name: "Kunal Verma", status: "Member", initials: "KV", color: "#8D857D" },
      { id: "stu-11", userId: "seed-arjun-mehta", name: "Arjun Mehta", status: "Member", initials: "AM", color: "#B7A594" },
      { id: "stu-12", userId: "seed-diya-kapoor", name: "Diya Kapoor", status: "Member", initials: "DK", color: "#542D3A" }
    ],
    pendingRequests: [],
    approvedUserIds: ["seed-ananya-iyer", "seed-kunal-verma", "seed-arjun-mehta", "seed-diya-kapoor"],
    rejectedUserIds: [],
    studyGoals: [
      { id: "goal-303-1", text: "Solve 3 Banker's safety sequence matrices", completed: true, createdBy: "Ananya Iyer" },
      { id: "goal-303-2", text: "Compare Gantt charts for SRTF vs Round Robin", completed: false, createdBy: "Kunal Verma" }
    ],
    sharedResources: [],
    chat: [
      { id: 1, sender: "Ananya Iyer", text: "Uploaded solved numericals for Banker's Algorithm safety state vector checks.", time: "05:20 PM", avatar: "AI" }
    ],
    documentSections: [
      {
        page: 1,
        title: "Section 4.1: Banker's Algorithm Safety State",
        text: "The safety algorithm determines whether the system is in a safe state:\n1. Let Work = Available, and Finish[i] = false for all processes.\n2. Find an index i such that Finish[i] == false and Need[i] <= Work.\n3. If such i exists, Work = Work + Allocation[i], Finish[i] = true, and repeat step 2.\n4. If all Finish[i] == true, the system is in a safe state.",
        insight: "Remember that an unsafe state is NOT necessarily a deadlock; it simply means deadlock cannot be guaranteed to be avoided."
      },
      {
        page: 2,
        title: "Section 4.2: CPU Scheduling Comparison",
        text: "• FCFS: Non-preemptive, suffers from Convoy Effect.\n• SJF: Optimal average waiting time, but requires knowing burst time in advance; can cause starvation of long processes.\n• Round Robin: Preemptive with time quantum q. Too large q degenerates to FCFS; too small q increases context-switch overhead.",
        insight: "Rule of thumb: 80% of CPU bursts should be shorter than the chosen time quantum."
      }
    ],
    totalPages: 2,
    defaultPage: 1
  },
  {
    id: "room-cs304",
    code: "CS-304",
    jitsiRoomName: "UniSphereStudyCS304NetworksTCP",
    visibility: "public",
    semester: "Semester 5",
    subject: "Computer Networks & Security",
    category: "Computer Networks",
    title: "TCP 3-Way Handshake & Subnetting",
    topic: "CIDR Addressing, TCP Flow Control & SYN Cookies",
    description:
      "Protocol flow diagrams for TCP connection establishment, sliding window flow control, and CIDR subnet calculation.",
    documentTitle: "Unit 5: Transport Layer & CIDR Addressing.pdf",
    scheduledStart: offsetMinutesIso(125),
    scheduledEnd: offsetMinutesIso(215),
    schedule: "Scheduled Sprint",
    host: "Vikram Malhotra",
    hostId: "seed-vikram-malhotra",
    hostPresent: false,
    maxMembers: 6,
    membersCount: 2,
    activeStudents: [
      { id: "stu-9", userId: "seed-vikram-malhotra", name: "Vikram Malhotra", status: "Host", initials: "VM", color: "#3B302A" },
      { id: "stu-10", userId: "seed-priya-nair", name: "Priya Nair", status: "Member", initials: "PN", color: "#8D857D" }
    ],
    pendingRequests: [],
    approvedUserIds: ["seed-vikram-malhotra", "seed-priya-nair"],
    rejectedUserIds: [],
    studyGoals: [
      { id: "goal-304-1", text: "Practice /26 and /28 CIDR subnetting drills", completed: false, createdBy: "Vikram Malhotra" }
    ],
    sharedResources: [],
    chat: [
      { id: 1, sender: "Vikram Malhotra", text: "Let's review SYN flood attacks and SYN cookies before viva.", time: "04:10 PM", avatar: "VM" }
    ],
    documentSections: [
      {
        page: 1,
        title: "Section 5.1: TCP 3-Way Handshake",
        text: "Step 1: Client sends SYN packet (seq = x) to server.\nStep 2: Server responds with SYN-ACK packet (seq = y, ack = x + 1).\nStep 3: Client sends ACK packet (seq = x + 1, ack = y + 1).\n\nConnection is established and bidirectional full-duplex data transfer can begin.",
        insight: "The sequence numbers are randomly generated (ISN) to prevent replay and spoofing attacks."
      },
      {
        page: 2,
        title: "Section 5.2: CIDR Subnetting Calculations",
        text: "For a /26 network:\n• Subnet mask = 255.255.255.192 (binary 11000000 in last octet).\n• Host bits = 32 - 26 = 6 bits.\n• Total addresses per subnet = 2^6 = 64.\n• Usable host addresses = 64 - 2 = 62 (first address is Network ID, last is Broadcast).",
        insight: "Always subtract 2 from total addresses when calculating usable host IPs."
      }
    ],
    totalPages: 2,
    defaultPage: 1
  },
  {
    id: "room-cs305",
    code: "PVT-704",
    jitsiRoomName: "UniSphereStudyPVT704LabPrep",
    visibility: "private",
    semester: "Semester 4",
    subject: "Database Management Systems",
    category: "DBMS",
    title: "DBMS Practical Viva & Project Peer Circle",
    topic: "ER Schema Defense & Stored Triggers",
    description:
      "Invite-only study group for our project squad preparing database lab viva questions and PL/SQL triggers.",
    documentTitle: "Project Team Viva Checklist.pdf",
    scheduledStart: offsetMinutesIso(-10),
    scheduledEnd: offsetMinutesIso(120),
    schedule: "Invite Only · Host Controlled",
    host: "Sneha Reddy",
    hostId: "seed-sneha-reddy",
    hostPresent: false,
    maxMembers: 5,
    membersCount: 1,
    activeStudents: [
      { id: "stu-15", userId: "seed-sneha-reddy", name: "Sneha Reddy", status: "Host", initials: "SR", color: "#3B302A" }
    ],
    pendingRequests: [],
    approvedUserIds: ["seed-sneha-reddy"],
    rejectedUserIds: [],
    studyGoals: [
      { id: "goal-305-1", text: "Prepare 2 trigger examples BEFORE INSERT/UPDATE", completed: false, createdBy: "Sneha Reddy" }
    ],
    sharedResources: [],
    chat: [
      { id: 1, sender: "Sneha Reddy", text: "Share the invite code PVT-704 only with teammates.", time: "06:00 PM", avatar: "SR" }
    ],
    documentSections: [
      {
        page: 1,
        title: "Viva Checklist: Triggers & Cursors",
        text: "• Difference between BEFORE and AFTER row-level triggers.\n• Implicit vs Explicit cursors and %NOTFOUND attribute.\n• Transaction commit/rollback inside exception blocks.",
        insight: "Test edge cases with NULL foreign keys before live viva."
      }
    ],
    totalPages: 1,
    defaultPage: 1
  }
];

export const DEMO_STUDY_MATERIALS = [
  {
    id: "demo-mat-avl",
    isDemo: true,
    title: "Data Structures and Algorithms – AVL Tree Notes",
    fileName: "Data Structures and Algorithms – AVL Tree Notes.pdf",
    fileType: "PDF",
    mimeType: "application/pdf",
    fileSizeLabel: "1.45 MB",
    subject: "Data Structures & Algorithms",
    topic: "AVL Rotations & Balance Factors",
    unit: "Unit 3",
    description: "Clearly labelled DEMO sample notes demonstrating side-by-side PDF navigation and Follow Along.",
    uploadedBy: "Aditi Sharma (DEMO Host)",
    uploadDate: "2026-04-01T10:00:00.000Z",
    totalPages: 4,
    pages: [
      {
        page: 1,
        title: "Page 1: Height-Balanced Binary Search Trees",
        text: "An AVL Tree (Adelson-Velsky and Landis) is a self-balancing Binary Search Tree where the height difference (Balance Factor) between left and right subtrees of every node is at most 1.\n\nBalance Factor BF(node) = height(node.left) - height(node.right) ∈ {-1, 0, +1}.\nNull child height is conventionally -1; a single leaf has height 0.",
        insight: "Guaranteed O(log n) worst-case lookup, insertion, and deletion time complexity."
      },
      {
        page: 2,
        title: "Page 2: Single Rotations (LL and RR)",
        text: "When inserting into the left subtree of a left child causes BF = +2:\n• LL Imbalance -> Perform Right Rotation around the unbalanced ancestor.\n\nWhen inserting into the right subtree of a right child causes BF = -2:\n• RR Imbalance -> Perform Left Rotation around the unbalanced ancestor.",
        insight: "Always re-attach the middle subtree to the rotated parent's opposite child pointer."
      },
      {
        page: 3,
        title: "Page 3: Double Rotations (LR and RL)",
        text: "• LR Rotation: Left-rotate the left child first (converting LR into LL), then Right-rotate the unbalanced root.\n• RL Rotation: Right-rotate the right child first (converting RL into RR), then Left-rotate the unbalanced root.",
        insight: "Double rotations always promote the grandchild up to become the new local subtree root."
      },
      {
        page: 4,
        title: "Page 4: Complexity & Deletion Cases",
        text: "• Search Time: O(log n)\n• Insertion: O(log n) time, at most 1 single or double rotation.\n• Deletion: O(log n) time, may require O(log n) rotations propagating upward to the root.",
        insight: "Compare AVL strict balancing (faster reads) vs Red-Black trees (fewer rotations on writes)."
      }
    ]
  },
  {
    id: "demo-mat-dbms",
    isDemo: true,
    title: "DBMS – Normalization Notes",
    fileName: "DBMS – Normalization Notes.pdf",
    fileType: "PDF",
    mimeType: "application/pdf",
    fileSizeLabel: "1.12 MB",
    subject: "Database Management Systems",
    topic: "1NF, 2NF, 3NF & BCNF Decomposition",
    unit: "Unit 2",
    description: "Clearly labelled DEMO DBMS revision packet covering functional dependencies and lossless joins.",
    uploadedBy: "Shweta Verma (DEMO Peer)",
    uploadDate: "2026-04-02T09:30:00.000Z",
    totalPages: 4,
    pages: [
      {
        page: 1,
        title: "Page 1: Why Normalization Matters",
        text: "Unnormalized schemas suffer from Update, Insertion, and Deletion Anomalies caused by redundant attribute storage.\n\nFunctional Dependency (X -> Y): Two tuples agreeing on X must agree on Y.",
        insight: "Determine all candidate keys first using attribute closure X+ before testing normal forms."
      },
      {
        page: 2,
        title: "Page 2: 1NF and 2NF (Partial Dependency)",
        text: "• First Normal Form (1NF): Every attribute contains atomic (indivisible) values.\n• Second Normal Form (2NF): Schema is in 1NF and no non-prime attribute is partially dependent on any candidate key.",
        insight: "If every candidate key is a single attribute, the relation is automatically in 2NF."
      },
      {
        page: 3,
        title: "Page 3: Third Normal Form (3NF)",
        text: "A relation R is in 3NF if for every non-trivial FD X -> A, either:\n1. X is a superkey of R, OR\n2. A is a prime attribute (part of some candidate key).\n\n3NF guarantees lossless join AND dependency preservation.",
        insight: "Look out for transitive dependencies between non-prime attributes."
      },
      {
        page: 4,
        title: "Page 4: Boyce-Codd Normal Form (BCNF)",
        text: "R is in BCNF if for every non-trivial FD X -> Y, X MUST be a superkey of R.\n\nTrade-off: Every binary (2-attribute) relation is guaranteed to be in BCNF, but decomposing multi-attribute relations to BCNF may lose dependency preservation.",
        insight: "Check whether decomposing R1 and R2 preserves common key overlap R1 ∩ R2 -> R1 or R2."
      }
    ]
  },
  {
    id: "demo-mat-java",
    isDemo: true,
    title: "Java – OOP Concepts",
    fileName: "Java – OOP Concepts.pdf",
    fileType: "PDF",
    mimeType: "application/pdf",
    fileSizeLabel: "980 KB",
    subject: "OOPS with Java",
    topic: "Encapsulation, Inheritance & Polymorphism",
    unit: "Unit 1",
    description: "Clearly labelled DEMO OOP concepts guide with runtime dispatch and interface comparisons.",
    uploadedBy: "Gungun Patel (DEMO Peer)",
    uploadDate: "2026-04-02T14:00:00.000Z",
    totalPages: 3,
    pages: [
      {
        page: 1,
        title: "Page 1: Four Pillars of Object-Oriented Programming",
        text: "1. Encapsulation: Bundling data + methods with access modifiers (private fields + public getters/setters).\n2. Abstraction: Exposing essential behavior via abstract classes and interfaces.\n3. Inheritance: Reusing and extending parent behavior (extends).\n4. Polymorphism: Same interface, multiple concrete behaviors.",
        insight: "Prefer composition ('has-a') over deep inheritance ('is-a') chains for flexibility."
      },
      {
        page: 2,
        title: "Page 2: Compile-Time vs Runtime Polymorphism",
        text: "• Method Overloading (Compile-Time): Same method name, different parameter signatures.\n• Method Overriding (Runtime Dynamic Dispatch): Subclass overrides superclass method; JVM invokes the runtime object's implementation via vtable lookup.",
        insight: "Static methods and private methods cannot be overridden in Java."
      },
      {
        page: 3,
        title: "Page 3: Abstract Class vs Interface",
        text: "• Abstract Class: Supports constructors, instance state fields, and single inheritance.\n• Interface: Supports multiple implementation, static/default methods, and functional lambdas.",
        insight: "Remember equals() and hashCode() contracts whenever overriding object equality."
      }
    ]
  },
  {
    id: "demo-mat-bs",
    isDemo: true,
    title: "DSA – Binary Search Notes",
    fileName: "DSA – Binary Search Notes.pdf",
    fileType: "PDF",
    mimeType: "application/pdf",
    fileSizeLabel: "840 KB",
    subject: "Data Structures & Algorithms",
    topic: "Binary Search & Lower/Upper Bounds",
    unit: "Unit 2",
    description: "Clearly labelled DEMO algorithm sheet covering overflow-safe midpoints and search-on-answer.",
    uploadedBy: "Aanvi Rao (DEMO Peer)",
    uploadDate: "2026-04-03T11:20:00.000Z",
    totalPages: 3,
    pages: [
      {
        page: 1,
        title: "Page 1: Classic Iterative Binary Search",
        text: "Given sorted array arr[0..n-1] and target x:\n• Initialize low = 0, high = n - 1.\n• Compute mid = low + Math.floor((high - low) / 2) to prevent 32-bit signed integer overflow.\n• Halves search interval each iteration: T(n) = T(n/2) + O(1) = O(log n).",
        insight: "Using (low + high) / 2 can overflow when low + high exceeds 2^31 - 1."
      },
      {
        page: 2,
        title: "Page 2: Lower Bound & Upper Bound Templates",
        text: "• Lower Bound: First index i where arr[i] >= target.\n• Upper Bound: First index i where arr[i] > target.\n• Occurrence count of target = upperBound(target) - lowerBound(target).",
        insight: "Consistent inclusive/exclusive bounds avoid off-by-one infinite loops."
      },
      {
        page: 3,
        title: "Page 3: Binary Search on Monotonic Answer Space",
        text: "Used when feasibility predicate feasible(mid) flips monotonically (FFF...TTT or TTT...FFF):\n• Allocate Minimum Pages / Koko Eating Bananas / Aggressive Cows.\n• Complexity: O(n log(maxRange)).",
        insight: "Verify monotonicity of your predicate function before applying binary search."
      }
    ]
  }
];
