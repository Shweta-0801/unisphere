export const INITIAL_NOTES = [
  {
    id: 1,
    title: "Complete DBMS Notes & SQL Cheatsheet",
    subject: "DBMS",
    category: "Handwritten Notes",
    topic: "SQL, Normalization (1NF-BCNF), Indexing & Transactions",
    description: "Crisp handwritten + typed revision notes covering ER diagrams, Relational Algebra, B+ Trees, Concurrency Control & ACID properties with 50+ solved semester questions.",
    seller: "Aanya Sharma",
    sellerCollege: "IIT Delhi '25",
    uploadedBy: "Aanya Sharma",
    uploadDate: "2026-03-10",
    fileFormat: "PDF",
    fileSize: 2516582,
    fileSizeLabel: "2.40 MB",
    price: 49,
    rating: 4.8,
    reviews: 4,
    reviewsList: [
      { id: "rev-1-1", userKey: "stu:rohan_mehta", userName: "Rohan Mehta", rating: 5, comment: "BCNF decomposition steps and SQL window query examples saved me before mid-terms.", createdAt: "2026-03-14", verifiedPurchase: true },
      { id: "rev-1-2", userKey: "stu:sneha_kapoor", userName: "Sneha Kapoor", rating: 5, comment: "Super clean B+ tree trace diagrams and viva questions at the end of every unit.", createdAt: "2026-03-18", verifiedPurchase: true },
      { id: "rev-1-3", userKey: "stu:kabir_nair", userName: "Kabir Nair", rating: 5, comment: "Very well structured handwritten sheets, easy to revise in 2 hours.", createdAt: "2026-03-22", verifiedPurchase: true },
      { id: "rev-1-4", userKey: "stu:divya_singh", userName: "Divya Singh", rating: 4, comment: "Great SQL cheatsheet! Would love a few more transaction schedule numericals.", createdAt: "2026-03-25", verifiedPurchase: true }
    ],
    semester: "4th Sem",
    course: "B.Tech CSE",
    pages: 22,
    badge: "Bestseller",
    color: "#6B1E2D",
    verified: true,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Page 1 (First 3)",
        title: "Unit 1: Introduction to Database Systems",
        content: "• Database Management System (DBMS) is software used to store, retrieve, and manage data efficiently.\n• Three-Schema Architecture:\n  1. Physical Level (Internal Schema): How data is physically stored in hardware.\n  2. Logical Level (Conceptual Schema): What data is stored and relationships among data.\n  3. View Level (External Schema): User-specific views of data subsets.\n• Data Independence: Logical vs Physical schema separation.",
        highlight: "Key Viva Question: Explain 3-tier DBMS architecture and physical data independence."
      },
      {
        pageNumber: 2,
        docPage: 2,
        label: "Page 2 (First 3)",
        title: "Unit 1: Entity-Relationship (ER) Modeling",
        content: "• Entity: Real-world object identifiable by attributes (e.g., Student, Course).\n• Entity Set: Collection of entities of the same type.\n• Key Types: Primary Key (No NULLs), Candidate Key, Foreign Key (Referential Integrity).\n• Cardinality Constraints: 1:1, 1:N, N:1, M:N.",
        highlight: "ER-to-Relational Mapping Rule: M:N relationship becomes a separate table with foreign keys."
      },
      {
        pageNumber: 3,
        docPage: 3,
        label: "Page 3 (First 3)",
        title: "Unit 2: Relational Algebra & Calculus",
        content: "• Fundamental Operations: Selection (σ), Projection (π), Union (∪), Set Difference (-), Cartesian Product (×), Rename (ρ).\n• Join Operations: Theta Join, Natural Join (⋈), Outer Joins (Left, Right, Full).\n• Division Operation (÷): Queries involving 'for all' conditions (e.g., students who took all courses).",
        highlight: "Exam Tip: Natural Join implicitly equates attributes having the exact same name across relations."
      },
      {
        pageNumber: 4,
        docPage: 20,
        label: "Page 20 (Last 3)",
        title: "Unit 5: Normalization & BCNF Decomposition",
        content: "• 1NF: Atomic attribute values only, no repeating groups.\n• 2NF: In 1NF and no partial dependency (non-prime attributes fully dependent on candidate keys).\n• 3NF: In 2NF and no transitive dependency (in X -> A, X is superkey or A is prime).\n• BCNF: For every functional dependency X -> A, X MUST be a superkey.",
        highlight: "Standard Proof: Every relation in BCNF is guaranteed in 3NF, but not vice-versa."
      },
      {
        pageNumber: 5,
        docPage: 21,
        label: "Page 21 (Last 3)",
        title: "Unit 5: Concurrency Control & Two-Phase Locking (2PL)",
        content: "• Conflict Serializability: Testing precedence graph for cycles.\n• Two-Phase Locking (2PL):\n  1. Growing Phase: Locks acquired, none released.\n  2. Shrinking Phase: Locks released, none acquired.\n• Strict 2PL: All exclusive locks held until commit to prevent cascading rollbacks.",
        highlight: "Viva Tip: Rigorous 2PL prevents deadlocks? No! 2PL guarantees serializability, but deadlocks can still occur."
      },
      {
        pageNumber: 6,
        docPage: 22,
        label: "Page 22 (Last 3)",
        title: "Unit 5: SQL Cheatsheet & High-Yield Queries",
        content: "• Nth Highest Salary:\n  SELECT DISTINCT salary FROM Employee e1 WHERE N-1 = (SELECT COUNT(DISTINCT salary) FROM Employee e2 WHERE e2.salary > e1.salary);\n• CTE with ROW_NUMBER() window function:\n  WITH Ranked AS (SELECT *, DENSE_RANK() OVER (ORDER BY salary DESC) as rnk FROM Employee) SELECT * FROM Ranked WHERE rnk = 2;",
        highlight: "Finals Gold: Understand DENSE_RANK() vs RANK() when handling tie values."
      }
    ]
  },
  {
    id: 2,
    title: "Data Structures & Algorithms in Java",
    subject: "Data Structures",
    category: "Digital Notes",
    topic: "Trees, Graphs, DP, Sorting & Complexity Analysis",
    description: "Complete DSA notes with clean Java code snippets, visual memory diagrams for LinkedLists, recursion trees, and dynamic programming state transitions.",
    seller: "Rahul Verma",
    sellerCollege: "NIT Trichy '24",
    uploadedBy: "Rahul Verma",
    uploadDate: "2026-03-18",
    fileFormat: "PDF",
    fileSize: 3460300,
    fileSizeLabel: "3.30 MB",
    price: 69,
    rating: 4.8,
    reviews: 5,
    reviewsList: [
      { id: "rev-2-1", userKey: "stu:ishaan_verma", userName: "Ishaan Verma", rating: 5, comment: "Recursion tree traces and DP state transition tables are crystal clear.", createdAt: "2026-03-21", verifiedPurchase: true },
      { id: "rev-2-2", userKey: "stu:meera_iyer", userName: "Meera Iyer", rating: 5, comment: "Best Java implementations for Dijkstra and segment trees.", createdAt: "2026-03-24", verifiedPurchase: true },
      { id: "rev-2-3", userKey: "stu:tarun_malhotra", userName: "Tarun Malhotra", rating: 5, comment: "Worth it for graph algorithms and complexity cheat sheet alone.", createdAt: "2026-03-27", verifiedPurchase: true },
      { id: "rev-2-4", userKey: "stu:ananya_roy", userName: "Ananya Roy", rating: 5, comment: "Very clean formatting and zero typos in Java code.", createdAt: "2026-03-29", verifiedPurchase: true },
      { id: "rev-2-5", userKey: "stu:dev_patel", userName: "Dev Patel", rating: 4, comment: "Comprehensive coverage of trees and DP.", createdAt: "2026-04-01", verifiedPurchase: true }
    ],
    semester: "3rd Sem",
    course: "B.Tech CSE/IT",
    pages: 35,
    badge: "Trending",
    color: "#059669",
    verified: true,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Page 1 (First 3)",
        title: "Unit 1: Asymptotic Notation & Array Operations",
        content: "• Big-O (Worst Case), Big-Omega (Best Case), Big-Theta (Average / Tight Bound).\n• Time Complexity Hierarchy: O(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(2^n).\n• Dynamic Arrays (ArrayList in Java): Doubling strategy amortized insertion time = O(1).",
        highlight: "Master Theorem: T(n) = aT(n/b) + f(n)."
      },
      {
        pageNumber: 2,
        docPage: 2,
        label: "Page 2 (First 3)",
        title: "Unit 1: Linked Lists & Two-Pointer Patterns",
        content: "• Singly vs Doubly vs Circular Linked Lists.\n• Fast & Slow Pointers (Floyd's Cycle Finding):\n  - Slow moves 1 step, Fast moves 2 steps.\n  - Meeting point confirms cycle presence.\n  - Reset slow to head, move both 1 step to locate cycle entry point.",
        highlight: "Classic Question: Detect and remove loop in a singly linked list in O(n) time and O(1) space."
      },
      {
        pageNumber: 3,
        docPage: 3,
        label: "Page 3 (First 3)",
        title: "Unit 2: Stacks, Queues & Monotonic Sequences",
        content: "• Stack: LIFO (Infix to Postfix conversion, balanced parentheses, Next Greater Element).\n• Queue: FIFO (Circular Queue modulo arithmetic, PriorityQueue using min/max heaps).\n• Monotonic Stack: Maintaining ascending or descending order for O(n) histogram queries.",
        highlight: "Interview Tip: Largest Rectangle in Histogram solved in O(n) using a monotonic stack."
      },
      {
        pageNumber: 4,
        docPage: 33,
        label: "Page 33 (Last 3)",
        title: "Unit 5: Graph Algorithms (BFS, DFS & Shortest Paths)",
        content: "• Graph Representations: Adjacency Matrix O(V^2) vs Adjacency List O(V + E).\n• BFS: Queue-based level-order traversal, shortest path in unweighted graphs.\n• DFS: Recursive backtracking, topological sorting via visited + stack.\n• Dijkstra's: Greedy single-source shortest path using priority queue O((V + E) log V).",
        highlight: "Critical Rule: Dijkstra fails on negative weight edges. Use Bellman-Ford instead."
      },
      {
        pageNumber: 5,
        docPage: 34,
        label: "Page 34 (Last 3)",
        title: "Unit 5: Dynamic Programming State Formulations",
        content: "• 0/1 Knapsack: dp[i][w] = max(dp[i-1][w], val[i-1] + dp[i-1][w-wt[i-1]])\n• Longest Common Subsequence (LCS):\n  - If match: 1 + dp[i-1][j-1]\n  - Else: max(dp[i-1][j], dp[i][j-1])\n• Coin Change: Minimum coins to reach target amount.",
        highlight: "Tip: Identify overlapping subproblems and optimal substructure before writing memoization."
      },
      {
        pageNumber: 6,
        docPage: 35,
        label: "Page 35 (Last 3)",
        title: "Unit 5: Quick Revision Formulas & Complexities",
        content: "• QuickSort: O(N log N) average, O(N^2) worst case.\n• MergeSort: O(N log N) guaranteed, requires O(N) auxiliary memory.\n• HeapSort: In-place O(N log N) using binary max-heap.\n• Binary Search: O(log N) on sorted array.",
        highlight: "Exam Summary: Stable sorting algorithms preserve relative order of equal keys (MergeSort, InsertionSort)."
      }
    ]
  },
  {
    id: 3,
    title: "Operating Systems: Core Concepts & CPU Scheduling",
    subject: "Operating Systems",
    category: "Study Guides",
    topic: "Processes, Threads, Semaphores, Deadlocks & Virtual Memory",
    description: "In-depth university exam prep covering Process Synchronization, Paging, TLB, Page Replacement (LRU/FIFO) and Inode structures.",
    seller: "Priya Patel",
    sellerCollege: "DTU Delhi '25",
    uploadedBy: "Priya Patel",
    uploadDate: "2026-03-14",
    fileFormat: "PDF",
    fileSize: 2883584,
    fileSizeLabel: "2.75 MB",
    price: 39,
    rating: 4.7,
    reviews: 3,
    reviewsList: [
      { id: "rev-3-1", userKey: "stu:kunal_bhatia", userName: "Kunal Bhatia", rating: 5, comment: "Banker's algorithm walkthrough and TLB formulas helped me score 27/30.", createdAt: "2026-03-19", verifiedPurchase: true },
      { id: "rev-3-2", userKey: "stu:riya_sen", userName: "Riya Sen", rating: 5, comment: "Belady's anomaly example and Gantt charts are super easy to follow.", createdAt: "2026-03-23", verifiedPurchase: true },
      { id: "rev-3-3", userKey: "stu:aman_joshi", userName: "Aman Joshi", rating: 4, comment: "Great summary for semaphores and page replacement.", createdAt: "2026-03-28", verifiedPurchase: true }
    ],
    semester: "4th Sem",
    course: "B.Tech CSE",
    pages: 28,
    badge: "Popular",
    color: "#D97706",
    verified: true,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Page 1 (First 3)",
        title: "Unit 1: Process vs Thread & PCB Structure",
        content: "• Process: Program in execution with own address space.\n• Thread: Lightweight unit of CPU execution sharing code/data segment with peer threads.\n• Context Switching: Saving CPU register state to PCB and loading another process PCB.",
        highlight: "Key Concept: User-level threads vs Kernel-level threads mapping models."
      },
      {
        pageNumber: 2,
        docPage: 2,
        label: "Page 2 (First 3)",
        title: "Unit 1: CPU Scheduling Algorithms & Gantt Charts",
        content: "• FCFS (First Come First Served): Convoy effect with long CPU bursts.\n• SJF (Shortest Job First): Optimal average waiting time (provably minimal).\n• SRTF (Shortest Remaining Time First): Preemptive variant of SJF.\n• Round Robin: Time quantum q trade-off between turnaround and responsiveness.",
        highlight: "Formula: Turnaround Time = Completion Time - Arrival Time; Waiting Time = Turnaround - Burst."
      },
      {
        pageNumber: 3,
        docPage: 3,
        label: "Page 3 (First 3)",
        title: "Unit 2: Inter-Process Communication & Critical Section",
        content: "• Critical Section Problem: Mutual Exclusion, Progress, Bounded Waiting.\n• Peterson's Solution: 2-process software solution using turn variable and flag array.\n• Semaphores: Counting vs Binary (Mutex). wait() (P) decrements, signal() (V) increments.",
        highlight: "Exam Warning: Semaphores can lead to priority inversion unless priority inheritance is used."
      },
      {
        pageNumber: 4,
        docPage: 26,
        label: "Page 26 (Last 3)",
        title: "Unit 4: Deadlocks & Banker's Safety Algorithm",
        content: "• 4 Necessary Conditions: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait.\n• Deadlock Avoidance: Banker's Algorithm with Allocation, Max, Available, Need matrices.\n• Need Matrix = Max - Allocation.\n• Safety Check: Finding a safe sequence where Work >= Need.",
        highlight: "Key Viva Point: Safe state guarantees deadlock-free execution, but unsafe does NOT always mean deadlocked."
      },
      {
        pageNumber: 5,
        docPage: 27,
        label: "Page 27 (Last 3)",
        title: "Unit 5: Virtual Memory & Page Replacement",
        content: "• Paging: Fixed-size frames in physical memory, logical pages in virtual address space.\n• TLB (Translation Lookaside Buffer): Hardware cache for fast page table address translation.\n• Page Replacement: FIFO (Belady's Anomaly), LRU (Least Recently Used), Optimal (Belady's Min).",
        highlight: "Belady's Anomaly: In FIFO, increasing frame count can paradoxically increase page faults."
      },
      {
        pageNumber: 6,
        docPage: 28,
        label: "Page 28 (Last 3)",
        title: "Unit 5: Unix File System & Inode Layout",
        content: "• Inode contains file metadata, size, permissions, and direct/indirect disk block pointers.\n• Direct pointers (12) + Single Indirect + Double Indirect + Triple Indirect pointers.\n• Maximum file size calculation based on block size.",
        highlight: "Exam Summary: Hard link shares inode number; Soft (symbolic) link has its own inode pointing to path."
      }
    ]
  },
  {
    id: 4,
    title: "Computer Networks: Top-Down Approach Notes",
    subject: "Computer Networks",
    category: "Subject Summaries",
    topic: "OSI & TCP/IP Layers, Subnetting (CIDR), Routing Protocols",
    description: "Illustrated guide to OSI 7 Layers, TCP 3-Way Handshake, Sliding Window Protocols, IPv4/IPv6 Subnetting tricks, and DNS.",
    seller: "Arjun Mehta",
    sellerCollege: "IIIT Hyderabad '24",
    uploadedBy: "Arjun Mehta",
    uploadDate: "2026-03-26",
    fileFormat: "PDF",
    fileSize: 3145728,
    fileSizeLabel: "3.00 MB",
    price: 0,
    rating: 4.8,
    reviews: 4,
    reviewsList: [
      { id: "rev-4-1", userKey: "stu:pooja_nair", userName: "Pooja Nair", rating: 5, comment: "Free gem! The CIDR subnetting shortcuts alone are gold.", createdAt: "2026-03-28", verifiedPurchase: true },
      { id: "rev-4-2", userKey: "stu:nikhil_rao", userName: "Nikhil Rao", rating: 5, comment: "TCP handshake and GBN vs SR comparison table is super helpful.", createdAt: "2026-03-30", verifiedPurchase: true },
      { id: "rev-4-3", userKey: "stu:saumya_das", userName: "Saumya Das", rating: 5, comment: "Cleanest CN notes on UniSphere.", createdAt: "2026-04-02", verifiedPurchase: true },
      { id: "rev-4-4", userKey: "stu:harshit_bansal", userName: "Harshit Bansal", rating: 4, comment: "Very concise routing protocol summaries.", createdAt: "2026-04-03", verifiedPurchase: true }
    ],
    semester: "5th Sem",
    course: "B.Tech CSE/ECE",
    pages: 30,
    badge: "Free Gem",
    color: "#2563EB",
    verified: true,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Page 1 (First 3)",
        title: "Unit 1: OSI 7-Layer vs TCP/IP Architecture",
        content: "• Application: HTTP, DNS, SMTP, FTP.\n• Transport: TCP (Reliable), UDP (Fast).\n• Network: IP, ICMP, Routing.\n• Data Link: Framing, MAC addressing, CRC error detection.\n• Physical: Bit transmission over physical medium.",
        highlight: "Mnemonic: Please Do Not Throw Sausage Pizza Away."
      },
      {
        pageNumber: 2,
        docPage: 2,
        label: "Page 2 (First 3)",
        title: "Unit 2: Transport Layer & TCP 3-Way Handshake",
        content: "• TCP Connection Setup:\n  1. Client -> Server: SYN (seq = x)\n  2. Server -> Client: SYN-ACK (seq = y, ack = x + 1)\n  3. Client -> Server: ACK (seq = x + 1, ack = y + 1)\n• TCP Teardown: 4-Way FIN-ACK handshake.",
        highlight: "Interview Question: Why 3-way handshake? Prevents duplicate historical connection requests from confusing server."
      },
      {
        pageNumber: 3,
        docPage: 3,
        label: "Page 3 (First 3)",
        title: "Unit 2: Sliding Window Protocols & Flow Control",
        content: "• Stop-and-Wait: Efficiency η = 1 / (1 + 2a), where a = Tprop / Ttrans.\n• Go-Back-N (GBN): Sender window size N, Receiver window size 1. Cumulative acknowledgements.\n• Selective Repeat (SR): Sender window = Receiver window = 2^(k-1). Independent frame buffers.",
        highlight: "Exam Tip: In GBN, discarded out-of-order frames force retransmission of entire window."
      },
      {
        pageNumber: 4,
        docPage: 28,
        label: "Page 28 (Last 3)",
        title: "Unit 4: IPv4 Addressing & CIDR Subnetting Tricks",
        content: "• IPv4: 32 bits divided into Network ID and Host ID.\n• Classless Inter-Domain Routing (CIDR) notation: /24 means 24 network bits, 8 host bits.\n• Usable hosts formula = 2^(32 - prefix) - 2 (subtract Network address & Broadcast address).\n• Subnet mask calculation table.",
        highlight: "Shortcut: /27 has 32 - 27 = 5 host bits => 2^5 - 2 = 30 usable host IP addresses."
      },
      {
        pageNumber: 5,
        docPage: 29,
        label: "Page 29 (Last 3)",
        title: "Unit 5: Routing Protocols (Distance Vector & Link State)",
        content: "• Distance Vector (Bellman-Ford): RIP (Routing Information Protocol), Count-to-Infinity problem, split horizon fix.\n• Link State (Dijkstra): OSPF (Open Shortest Path First), flooding link-state advertisements (LSAs).\n• Border Gateway Protocol (BGP): Path-vector protocol between Autonomous Systems (AS).",
        highlight: "Viva Point: OSPF converges faster than RIP and avoids count-to-infinity."
      },
      {
        pageNumber: 6,
        docPage: 30,
        label: "Page 30 (Last 3)",
        title: "Unit 5: Application Protocols (DNS & HTTP Versions)",
        content: "• DNS: Port 53 UDP, hierarchical root -> TLD (.com, .edu) -> authoritative nameservers.\n• HTTP/1.1: Persistent TCP connections with head-of-line blocking.\n• HTTP/2: Binary framing, multiplexing multiple streams over single connection.\n• HTTP/3: QUIC protocol over UDP eliminating TCP HOL blocking.",
        highlight: "Exam Summary: HTTPS uses TLS on port 443 with asymmetric public key exchange and symmetric AES session encryption."
      }
    ]
  }
];

export const SEMESTER_LIST = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8"
];

export const SEMESTER_CURRICULUM = {
  "Semester 1": [
    {
      code: "MA-101",
      name: "Engineering Mathematics I",
      icon: "📐",
      description: "Linear algebra, calculus, matrices, and differential equations."
    },
    {
      code: "CS-101",
      name: "Programming in C",
      icon: "💻",
      description: "Pointers, arrays, functions, structures, and file handling."
    },
    {
      code: "EC-102",
      name: "Digital Logic Design",
      icon: "🔌",
      description: "Boolean algebra, K-maps, combinational & sequential circuits."
    },
    {
      code: "EE-101",
      name: "Basic Electrical Engineering",
      icon: "⚡",
      description: "DC/AC circuits, transformers, and network theorems."
    }
  ],
  "Semester 2": [
    {
      code: "MA-201",
      name: "Engineering Mathematics II",
      icon: "📊",
      description: "Probability, Laplace transforms, and complex analysis."
    },
    {
      code: "CS-201",
      name: "OOPS with Java",
      icon: "☕",
      description: "Classes, inheritance, polymorphism, exceptions, and collections."
    },
    {
      code: "CS-202",
      name: "Discrete Mathematics",
      icon: "🔢",
      description: "Propositional logic, relations, sets, combinatorics, and graphs."
    },
    {
      code: "CS-203",
      name: "Data Structures Foundations",
      icon: "🧱",
      description: "Arrays, linked lists, stacks, queues, and recursion."
    }
  ],
  "Semester 3": [
    {
      code: "CS-301",
      name: "Data Structures",
      icon: "🌳",
      description: "Trees, AVL rotations, graphs, dynamic programming & complexity."
    },
    {
      code: "CS-302",
      name: "Discrete Structures",
      icon: "🧮",
      description: "Algebraic structures, lattices, recurrence relations & graph theory."
    },
    {
      code: "CS-303",
      name: "Object-Oriented Programming",
      icon: "🧩",
      description: "Design patterns, interfaces, generics, and SOLID principles."
    },
    {
      code: "CS-304",
      name: "Frontend Development",
      icon: "🎨",
      description: "Semantic HTML, modern CSS, JavaScript ES6+, and React fundamentals."
    }
  ],
  "Semester 4": [
    {
      code: "CS-401",
      name: "DBMS",
      icon: "🗄️",
      description: "ER modeling, SQL, normalization (1NF–BCNF), indexing & ACID."
    },
    {
      code: "CS-402",
      name: "Operating Systems",
      icon: "⚙️",
      description: "CPU scheduling, semaphores, deadlocks & virtual memory paging."
    },
    {
      code: "CS-403",
      name: "Design & Analysis of Algorithms",
      icon: "📈",
      description: "Divide & conquer, greedy, DP, backtracking & NP-completeness."
    },
    {
      code: "CS-404",
      name: "Software Engineering",
      icon: "🛠️",
      description: "SDLC, agile methodologies, UML modeling, and software testing."
    }
  ],
  "Semester 5": [
    {
      code: "CS-501",
      name: "Computer Networks",
      icon: "🌐",
      description: "OSI & TCP/IP layers, CIDR subnetting, routing & transport protocols."
    },
    {
      code: "CS-502",
      name: "Theory of Computation",
      icon: "🔄",
      description: "Finite automata, context-free grammars & Turing machines."
    },
    {
      code: "CS-503",
      name: "Web Engineering",
      icon: "🕸️",
      description: "REST APIs, authentication, state architecture, and deployment."
    },
    {
      code: "CS-504",
      name: "Computer Architecture",
      icon: "🖥️",
      description: "Pipelining, cache coherence, instruction sets & memory hierarchy."
    }
  ],
  "Semester 6": [
    {
      code: "CS-601",
      name: "AI & Machine Learning",
      icon: "🤖",
      description: "Search algorithms, supervised/unsupervised learning & neural nets."
    },
    {
      code: "CS-602",
      name: "Compiler Design",
      icon: "🛠️",
      description: "Lexical analysis, LL/LR parsing, semantic checks & code generation."
    },
    {
      code: "CS-603",
      name: "Cloud Computing",
      icon: "☁️",
      description: "Virtualization, containers, serverless & distributed storage."
    },
    {
      code: "CS-604",
      name: "Information Security",
      icon: "🔐",
      description: "Symmetric/asymmetric cryptography, TLS, PKI & network defense."
    }
  ],
  "Semester 7": [
    {
      code: "CS-701",
      name: "Distributed Systems",
      icon: "🔗",
      description: "Consensus (Raft/Paxos), replication, logical clocks & CAP theorem."
    },
    {
      code: "CS-702",
      name: "Deep Learning",
      icon: "🧠",
      description: "CNNs, RNNs, transformers, attention & backpropagation."
    },
    {
      code: "CS-703",
      name: "Big Data Analytics",
      icon: "📉",
      description: "MapReduce, Spark streaming, NoSQL & data pipelines."
    },
    {
      code: "CS-704",
      name: "DevOps & Microservices",
      icon: "🚀",
      description: "CI/CD pipelines, Kubernetes orchestration & observability."
    }
  ],
  "Semester 8": [
    {
      code: "CS-801",
      name: "Natural Language Processing",
      icon: "💬",
      description: "Tokenization, embeddings, sequence models & LLM architectures."
    },
    {
      code: "CS-802",
      name: "Blockchain & Web3",
      icon: "⛓️",
      description: "Smart contracts, cryptographic ledgers & decentralized consensus."
    },
    {
      code: "CS-803",
      name: "Capstone Project & Ethics",
      icon: "🎓",
      description: "System design documentation, viva preparation & AI ethics."
    }
  ]
};

export const SUBJECTS_LIST = [
  "All Subjects",
  "DBMS",
  "Data Structures",
  "Operating Systems",
  "Computer Networks",
  "AI & Machine Learning",
  "Compiler Design"
];

export const INITIAL_STUDY_ROOMS = [
  {
    id: "room-402",
    code: "#402",
    title: "DBMS Exam Sprint: Normalization & BCNF",
    topic: "BCNF vs 3NF Decomposition & Lossless Join Tests",
    subject: "DBMS",
    noteId: 1,
    host: "Aanya Sharma",
    hostCollege: "IIT Delhi",
    totalPages: 22,
    currentPage: 7,
    passcode: "",
    isPrivate: false,
    activeStudents: [
      { id: "s-1", name: "Aanya Sharma", isHost: true, online: true, page: 7 },
      { id: "s-2", name: "Rohan Gupta", isHost: false, online: true, page: 7 },
      { id: "s-3", name: "Meera Nair", isHost: false, online: true, page: 8 },
      { id: "s-4", name: "Vikram Sen", isHost: false, online: false, page: 6 }
    ],
    messages: [
      {
        id: "m-1",
        sender: "Aanya Sharma",
        text: "Let's review the Lossless Join decomposition theorem on Page 7.",
        time: "10:14 AM"
      },
      {
        id: "m-2",
        sender: "Rohan Gupta",
        text: "Does R1 ∩ R2 -> R1 or R2 condition apply here?",
        time: "10:15 AM"
      }
    ]
  },
  {
    id: "room-403",
    code: "#403",
    title: "DSA Graph Algorithms: Dijkstra & MST",
    topic: "Kruskal vs Prim Algorithms & Disjoint Set Union",
    subject: "Data Structures",
    noteId: 2,
    host: "Rahul Verma",
    hostCollege: "NIT Trichy",
    totalPages: 35,
    currentPage: 14,
    passcode: "dsa2026",
    isPrivate: true,
    activeStudents: [
      { id: "s-5", name: "Rahul Verma", isHost: true, online: true, page: 14 },
      { id: "s-6", name: "Sneha Roy", isHost: false, online: true, page: 14 }
    ],
    messages: [
      {
        id: "m-3",
        sender: "Rahul Verma",
        text: "Kruskal is optimal for sparse graphs O(E log V).",
        time: "11:02 AM"
      }
    ]
  }
];

function offsetIsoDate(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const TEACHER_RESOURCE_CATEGORIES = [
  "Assignments",
  "Lecture Notes",
  "Question Banks",
  "Presentations",
  "Reference Materials"
];

export const MARKETPLACE_CATEGORIES = [
  "Handwritten Notes",
  "Digital Notes",
  "Previous Year Question Papers",
  "Study Guides",
  "PPT Presentations",
  "Project Documentation",
  "Subject Summaries",
  "Other Academic Resources"
];

export const INITIAL_FACULTY_MATERIALS = [
  {
    id: "fac-mat-1",
    category: "Presentations",
    title: "Module 3 Lecture Slides: B-Trees, BCNF & Query Optimization",
    semester: "Semester 4",
    subject: "DBMS",
    facultyName: "Dr. Evelyn Reed",
    facultyRole: "Professor & Head of Department",
    uploadDate: offsetIsoDate(-12),
    fileName: "CS401_Module3_BCNF_BPlusTrees.pdf",
    fileType: "application/pdf",
    fileSize: 2450000,
    fileSizeLabel: "2.34 MB",
    pages: 28,
    description: "Official faculty lecture deck covering lossless join decomposition, dependency preservation, and B+ tree insertion/splitting.",
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Slide 1",
        title: "BCNF vs 3NF Decomposition Criteria",
        content: "• 3NF: For every X -> Y, X is a superkey OR Y is a prime attribute.\n• BCNF: For every non-trivial X -> Y, X MUST be a superkey.\n• Key Trade-off: 3NF always preserves dependencies; BCNF guarantees zero FD-based redundancy.",
        highlight: "Faculty Note: Expect 1 decomposition proof in End-Term Section B."
      },
      {
        pageNumber: 2,
        docPage: 2,
        label: "Slide 2",
        title: "B+ Tree Indexing & Order Calculations",
        content: "• Internal nodes store routing keys + child pointers only.\n• Leaf nodes store data pointers and are linked sequentially for range queries.\n• Minimum fill factor: ceil(p/2) pointers per internal node.",
        highlight: "Compare sequential scan cost vs B+ Tree height O(log_p N)."
      }
    ]
  },
  {
    id: "fac-mat-2",
    category: "Presentations",
    title: "Lecture Presentation: Process Synchronization & Semaphores",
    semester: "Semester 4",
    subject: "Operating Systems",
    facultyName: "Dr. Ananya Sharma",
    facultyRole: "Associate Professor",
    uploadDate: offsetIsoDate(-8),
    fileName: "CS402_Synchronization_Semaphores.pptx",
    fileType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    fileSize: 1840000,
    fileSizeLabel: "1.75 MB",
    pages: 22,
    description: "Complete PPT slides on critical section requirements, mutex locks, Producer-Consumer semaphores, and Readers-Writers.",
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Slide 1",
        title: "Critical Section Problem Criteria",
        content: "1. Mutual Exclusion: At most one process inside CS.\n2. Progress: Selection cannot be postponed indefinitely.\n3. Bounded Waiting: Limit on how many times others enter before a waiting process.",
        highlight: "Review Peterson's 2-process software solution before Lab 4."
      }
    ]
  },
  {
    id: "fac-mat-3",
    category: "Lecture Notes",
    title: "Official DSA Lecture Pack: AVL Trees & Graph Traversals",
    semester: "Semester 3",
    subject: "Data Structures",
    facultyName: "Dr. Ananya Sharma",
    facultyRole: "Associate Professor",
    uploadDate: offsetIsoDate(-6),
    fileName: "CS301_AVL_Trees_BFS_DFS.pdf",
    fileType: "application/pdf",
    fileSize: 3120000,
    fileSizeLabel: "2.98 MB",
    pages: 32,
    description: "Department-approved lecture slides for LL/RR/LR/RL rotations, BFS shortest paths, and DFS topological sorting.",
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Slide 1",
        title: "AVL Balance Factor & Rotation Triggers",
        content: "• Balance Factor = height(left) - height(right) ∈ {-1, 0, +1}.\n• LR Rotation: Rotate Left child Left, then Root Right.\n• RL Rotation: Rotate Right child Right, then Root Left.",
        highlight: "Always annotate node heights after each insertion step."
      }
    ]
  },
  {
    id: "fac-mat-4",
    category: "Lecture Notes",
    title: "Java Collections, Generics & Exception Hierarchy Deck",
    semester: "Semester 2",
    subject: "OOPS with Java",
    facultyName: "Prof. Vikramaditya Rao",
    facultyRole: "Assistant Professor",
    uploadDate: offsetIsoDate(-10),
    fileName: "CS201_Java_Collections_Generics.pdf",
    fileType: "application/pdf",
    fileSize: 1540000,
    fileSizeLabel: "1.47 MB",
    pages: 24,
    description: "Faculty slides covering ArrayList vs LinkedList, HashMap internals, checked vs unchecked exceptions, and Comparable vs Comparator.",
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Slide 1",
        title: "HashMap Internal Working in Java",
        content: "• Uses hashCode() to compute bucket index and equals() to resolve collisions.\n• Treeify threshold = 8 entries per bucket (converts linked list to balanced RB-Tree).",
        highlight: "Remember the equals() and hashCode() contract for custom keys."
      }
    ]
  }
];

export const INITIAL_FACULTY_ASSIGNMENTS = [
  {
    id: "tc-asg-1",
    category: "Assignments",
    title: "Assignment 4: Normal Forms & BCNF Decomposition",
    semester: "Semester 4",
    subject: "DBMS",
    facultyName: "Dr. Evelyn Reed",
    description: "Decompose the given university course-registration schema into 3NF and BCNF, proving lossless join and dependency preservation.",
    assignedDate: offsetIsoDate(-7),
    dueDate: offsetIsoDate(2), // Approaching deadline (2 days left)
    submissionInstructions: "Upload a single PDF containing relational schemas, FD closures, and chase test tables named <RollNo>_BCNF.pdf.",
    fileName: "DBMS_Assignment4_Schema_Sheet.pdf",
    fileType: "application/pdf",
    fileSize: 640000,
    fileSizeLabel: "625.0 KB",
    totalMarks: 25,
    submissions: {}
  },
  {
    id: "tc-asg-2",
    category: "Assignments",
    title: "Lab Task 3: SQL Joins & Window Functions",
    semester: "Semester 4",
    subject: "DBMS",
    facultyName: "Dr. Evelyn Reed",
    description: "Write optimized SQL queries using CTEs, DENSE_RANK(), and correlated subqueries on the sample employee dataset.",
    assignedDate: offsetIsoDate(-14),
    dueDate: offsetIsoDate(-3), // Overdue unless submitted
    submissionInstructions: "Attach your .sql or .txt script file with sample query outputs included as comments.",
    fileName: "DBMS_Lab3_Window_Functions.txt",
    fileType: "text/plain",
    fileSize: 4200,
    fileSizeLabel: "4.1 KB",
    totalMarks: 20,
    submissions: {}
  },
  {
    id: "tc-asg-3",
    category: "Assignments",
    title: "Assignment 5: Banker's Algorithm & Page Replacement",
    semester: "Semester 4",
    subject: "Operating Systems",
    facultyName: "Dr. Ananya Sharma",
    description: "Compute safe sequence matrices for 5 processes and compare FIFO vs LRU page fault counts on the reference string.",
    assignedDate: offsetIsoDate(-2),
    dueDate: offsetIsoDate(9), // Pending (9 days left)
    submissionInstructions: "Submit neatly scanned handwritten steps or typed PDF showing Need matrix and frame allocation table.",
    fileName: "OS_Assignment5_Deadlocks_Paging.pdf",
    fileType: "application/pdf",
    fileSize: 510000,
    fileSizeLabel: "498.0 KB",
    totalMarks: 30,
    submissions: {}
  },
  {
    id: "tc-asg-4",
    category: "Assignments",
    title: "Problem Set 3: AVL Tree Rotations & Dijkstra Implementation",
    semester: "Semester 3",
    subject: "Data Structures",
    facultyName: "Dr. Ananya Sharma",
    description: "Implement self-balancing AVL insert/delete and benchmark Dijkstra with binary min-heap on sparse graphs.",
    assignedDate: offsetIsoDate(-5),
    dueDate: offsetIsoDate(2), // Approaching deadline
    submissionInstructions: "Submit source code or documented PDF walkthrough with time complexity proofs.",
    fileName: "CS301_PS3_AVL_Dijkstra.pdf",
    fileType: "application/pdf",
    fileSize: 720000,
    fileSizeLabel: "703.1 KB",
    totalMarks: 30,
    submissions: {}
  }
];

export const INITIAL_ADDITIONAL_RESOURCES = [
  {
    id: "fac-res-1",
    category: "Question Banks",
    title: "DBMS End-Term High-Yield 50 Questions Bank",
    semester: "Semester 4",
    subject: "DBMS",
    facultyName: "Dr. Evelyn Reed",
    uploadDate: offsetIsoDate(-4),
    description: "Curated unit-wise viva and long-answer questions covering ER-to-Relational mapping, 2PL, timestamp ordering, and BCNF.",
    fileName: "DBMS_Important_Questions_2026.pdf",
    fileType: "application/pdf",
    fileSize: 890000,
    fileSizeLabel: "869.1 KB",
    pages: 12,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Unit 1–3",
        title: "Top Important Questions: Normalization & Transactions",
        content: "Q1. Prove that every 2-attribute relation is always in BCNF.\nQ2. Differentiate Conflict Serializability vs View Serializability with an example schedule.\nQ3. Explain Strict 2PL and why it prevents cascading aborts.",
        highlight: "Focus on precedence graph cycle detection for 10-mark problems."
      }
    ]
  },
  {
    id: "fac-res-2",
    category: "Question Banks",
    title: "DBMS University End-Term Paper (2024 & 2025 Solved)",
    semester: "Semester 4",
    subject: "DBMS",
    facultyName: "Dr. Evelyn Reed",
    uploadDate: offsetIsoDate(-9),
    description: "Previous 2 years' university question papers with official marking scheme and model SQL solutions.",
    fileName: "DBMS_PYQ_2024_2025_Solved.pdf",
    fileType: "application/pdf",
    fileSize: 2150000,
    fileSizeLabel: "2.05 MB",
    pages: 18,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Paper 2025",
        title: "2025 End-Term Examination Paper — Section A",
        content: "1(a) Define Physical vs Logical Data Independence (4 Marks).\n1(b) Given R(A,B,C,D,E) and FDs {AB->C, C->D, D->E}, find all candidate keys (6 Marks).",
        highlight: "Model answer key included on Pages 10–18."
      }
    ]
  },
  {
    id: "fac-res-3",
    category: "Reference Materials",
    title: "Extra Doubt-Clearing Lab Session & Viva Guidelines",
    semester: "Semester 4",
    subject: "DBMS",
    facultyName: "Dr. Evelyn Reed",
    uploadDate: offsetIsoDate(-1),
    description: "Friday 03:30 PM – 05:00 PM in Database Lab 2. Bring your Assignment 4 schema derivations and SQL lab journal for pre-viva sign-off.",
    fileName: null,
    fileType: null,
    fileSize: null,
    fileSizeLabel: null,
    pages: 1,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Notice",
        title: "Faculty Announcement: Viva & Lab Sign-Off Schedule",
        content: "• Venue: Database Lab 2 (Academic Block B)\n• Timing: Friday 03:30 PM – 05:00 PM\n• Mandatory Items: Practical record + Assignment 4 printout/PDF.",
        highlight: "Attendance will be recorded for viva readiness."
      }
    ]
  },
  {
    id: "fac-res-4",
    category: "Reference Materials",
    title: "Operating Systems Quick Reference: Deadlocks & Memory Formulas",
    semester: "Semester 4",
    subject: "Operating Systems",
    facultyName: "Dr. Ananya Sharma",
    uploadDate: offsetIsoDate(-5),
    description: "One-page formula sheet for EAT (Effective Access Time), TLB hit ratio, and multilevel paging address split.",
    fileName: "OS_Memory_Formulas_Ref.pdf",
    fileType: "application/pdf",
    fileSize: 420000,
    fileSizeLabel: "410.2 KB",
    pages: 4,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Formula Sheet",
        title: "TLB & Virtual Memory Formulas",
        content: "• EAT = α(TLB + Mem) + (1 - α)(TLB + 2·Mem)\n• Page Offset bits = log2(Page Size)\n• Number of Pages = Virtual Address Space / Page Size",
        highlight: "Verify whether page table levels add extra memory lookups."
      }
    ]
  },
  {
    id: "fac-res-5",
    category: "Lecture Notes",
    title: "Data Structures Unit 4: Dynamic Programming & Memoization Notes",
    semester: "Semester 3",
    subject: "Data Structures",
    facultyName: "Dr. Ananya Sharma",
    uploadDate: offsetIsoDate(-3),
    description: "Annotated faculty notes comparing top-down memoization vs bottom-up tabulation for LCS, LIS, and Matrix Chain Multiplication.",
    fileName: "CS301_DP_Faculty_Notes.pdf",
    fileType: "application/pdf",
    fileSize: 1680000,
    fileSizeLabel: "1.60 MB",
    pages: 16,
    previewPages: [
      {
        pageNumber: 1,
        docPage: 1,
        label: "Unit 4",
        title: "Matrix Chain Multiplication Recurrence",
        content: "m[i][j] = min_{i <= k < j} (m[i][k] + m[k+1][j] + p[i-1]*p[k]*p[j])\nTime Complexity: O(n^3), Space Complexity: O(n^2).",
        highlight: "Show parenthesization split table k[i][j] in exams."
      }
    ]
  }
];