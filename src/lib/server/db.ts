import { createHash, randomBytes, randomUUID } from "node:crypto";
import { accessSync, constants, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_USER_ID, hashPassword } from "./auth";
import {
  Document,
  Flashcard,
  NotificationItem,
  Question,
  Quiz,
  Result,
  Stats,
  User,
} from "@/lib/types";

type StoredUser = User & {
  passwordHash: string;
  passwordSalt: string;
};

type StoredDocument = Document & {
  userId: string;
};

type StoredQuiz = Quiz & {
  userId: string;
};

type StoredResult = Result & {
  userId: string;
};

type StoredNotification = NotificationItem & {
  userId: string;
};

type StoredPasswordReset = {
  tokenHash: string;
  userId: string;
  expiresAt: number;
  used: boolean;
};

type DatabaseSchema = {
  users: StoredUser[];
  documents: StoredDocument[];
  quizzes: StoredQuiz[];
  results: StoredResult[];
  notifications: StoredNotification[];
  passwordResets: StoredPasswordReset[];
};

const EMPTY_DB: DatabaseSchema = {
  users: [],
  documents: [],
  quizzes: [],
  results: [],
  notifications: [],
  passwordResets: [],
};

let dbLock: Promise<unknown> = Promise.resolve();

function isDirWritable(dirPath: string): boolean {
  try {
    accessSync(dirPath, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function getDbFilePath(): string {
  const configured = process.env.DATA_DIR?.trim();
  if (configured) {
    return path.join(configured, "studyai.db.json");
  }
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY,
  );
  if (isServerless || !isDirWritable(process.cwd())) {
    return path.join(os.tmpdir(), "studyai-data", "studyai.db.json");
  }
  return path.join(process.cwd(), "data", "studyai.db.json");
}

function withDbLock<T>(operation: () => Promise<T>): Promise<T> {
  const next = dbLock.then(operation, operation);
  dbLock = next.catch(() => undefined);
  return next;
}

async function readDbUnsafe(): Promise<DatabaseSchema> {
  const filePath = getDbFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
      results: Array.isArray(parsed.results) ? parsed.results : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      passwordResets: Array.isArray(parsed.passwordResets) ? parsed.passwordResets : [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
      return structuredClone(EMPTY_DB);
    }
    throw error;
  }
}

async function writeDbUnsafe(data: DatabaseSchema): Promise<void> {
  const filePath = getDbFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  const serialized = JSON.stringify(data, null, 2);
  await fs.writeFile(tempPath, serialized, "utf8");
  try {
    await fs.rename(tempPath, filePath);
  } catch {
    await fs.writeFile(filePath, serialized, "utf8");
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
  }
}

function toPublicUser(user: StoredUser): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    notificationsEnabled: user.notificationsEnabled,
    createdAt: user.createdAt,
  };
}

function daysBetweenUtc(aIsoDate: string, bIsoDate: string): number {
  const aMs = Date.parse(`${aIsoDate}T00:00:00.000Z`);
  const bMs = Date.parse(`${bIsoDate}T00:00:00.000Z`);
  return Math.round((aMs - bMs) / 86400000);
}

/**
 * Computes active study streak in days; returns 0 if the most recent quiz is older than yesterday.
 */
export function calculateStreakDays(results: Pick<Result, "takenAt">[], now = new Date()): number {
  if (results.length === 0) return 0;
  const uniqueDates = Array.from(
    new Set(results.map((r) => new Date(r.takenAt).toISOString().slice(0, 10))),
  )
    .sort()
    .reverse();

  const today = now.toISOString().slice(0, 10);
  const gapFromToday = daysBetweenUtc(today, uniqueDates[0]);
  if (gapFromToday > 1) return 0;

  let streak = 1;
  for (let i = 1; i < uniqueDates.length; i += 1) {
    if (daysBetweenUtc(uniqueDates[i - 1], uniqueDates[i]) === 1) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

type DemoSeedTemplate = {
  slug: string;
  title: string;
  content: string;
  summary: string;
  keyPoints: string[];
  flashcards: Flashcard[];
  questions: Question[];
  daysAgo: number;
};

const DEMO_TEMPLATES: DemoSeedTemplate[] = [
  {
    slug: "demo-os",
    title: "Operating Systems - Process Scheduling",
    content:
      "Process scheduling determines which ready process receives the CPU and for how long. First-Come First-Served (FCFS) runs tasks in arrival order but can cause convoy effects when a long CPU burst blocks shorter jobs. Shortest Job First (SJF) minimizes average waiting time if burst lengths are known, while Round Robin assigns each process a fixed time quantum to keep interactive systems responsive.",
    summary:
      "Process scheduling coordinates CPU access among ready processes. FCFS is simple but can create convoy effects, while SJF minimizes average waiting time when burst lengths are known. Round Robin improves responsiveness by assigning each process a time quantum.",
    keyPoints: [
      "FCFS executes processes strictly in arrival order and risks convoy effects",
      "Shortest Job First minimizes average waiting time when burst times are known",
      "Round Robin guarantees bounded response time using a fixed time quantum",
      "Context switching overhead grows if the time quantum is set too small",
    ],
    flashcards: [
      {
        id: "os-fc-1",
        front: "What causes the convoy effect in FCFS scheduling?",
        back: "Several short I/O-bound processes get stuck waiting behind one long CPU-bound process.",
      },
      {
        id: "os-fc-2",
        front: "Which metric does Shortest Job First (SJF) optimize?",
        back: "SJF minimizes average waiting time across a set of ready processes.",
      },
      {
        id: "os-fc-3",
        front: "How does Round Robin maintain fairness and responsiveness?",
        back: "It gives every ready process an equal time quantum before rotating to the back of the queue.",
      },
      {
        id: "os-fc-4",
        front: "What happens if a Round Robin time quantum is too short?",
        back: "Frequent context switches waste CPU cycles on overhead instead of productive execution.",
      },
    ],
    questions: [
      {
        id: "os-q1",
        question: "Which scheduling algorithm can suffer from the convoy effect when a long CPU burst arrives first?",
        options: [
          "Round Robin",
          "First-Come, First-Served (FCFS)",
          "Shortest Remaining Time First",
          "Multilevel Feedback Queue",
        ],
        answerIndex: 1,
        explanation: "FCFS runs jobs in arrival order, forcing shorter processes to wait behind a long CPU-bound process.",
      },
      {
        id: "os-q2",
        question: "What is the primary strength of Shortest Job First (SJF) scheduling?",
        options: [
          "It requires zero knowledge of burst times",
          "It eliminates starvation for long processes",
          "It prevents context switches completely",
          "It achieves the minimum possible average waiting time",
        ],
        answerIndex: 3,
        explanation: "Scheduling shorter bursts first reduces cumulative waiting time across queued processes.",
      },
      {
        id: "os-q3",
        question: "Which mechanism defines Round Robin scheduling in interactive systems?",
        options: [
          "A fixed time quantum per ready process",
          "Static priority numbers assigned at compile time",
          "Running the newest thread to completion",
          "Disabling hardware timer interrupts",
        ],
        answerIndex: 0,
        explanation: "Round Robin preempts each running process after one time quantum so every task stays responsive.",
      },
      {
        id: "os-q4",
        question: "What trade-off appears if the Round Robin time quantum is made extremely small?",
        options: [
          "FCFS behavior takes over completely",
          "Memory fragmentation doubles",
          "Context-switching overhead consumes excessive CPU time",
          "Starvation becomes guaranteed for short tasks",
        ],
        answerIndex: 2,
        explanation: "Preempting too frequently forces the OS to save and restore process state constantly.",
      },
      {
        id: "os-q5",
        question: "As the Round Robin time quantum approaches infinity, how does the scheduler behave?",
        options: [
          "Like Shortest Job First",
          "Like First-Come, First-Served (FCFS)",
          "Like Priority Aging",
          "Like Earliest Deadline First",
        ],
        answerIndex: 1,
        explanation: "If no process exceeds the quantum, every task runs to completion in arrival order.",
      },
    ],
    daysAgo: 0,
  },
  {
    slug: "demo-db",
    title: "Database Systems - Normalization",
    content:
      "Normalization organizes relational tables to reduce data redundancy and prevent update, insertion, and deletion anomalies. First Normal Form (1NF) requires atomic values without repeating groups. Second Normal Form (2NF) removes partial dependencies on a composite primary key, and Third Normal Form (3NF) eliminates transitive dependencies between non-key attributes.",
    summary:
      "Normalization decomposes relations into focused tables while preserving functional dependencies. First, second, and third normal forms progressively remove repeating groups, partial dependencies, and transitive dependencies to stop update anomalies.",
    keyPoints: [
      "1NF enforces atomic attribute values and eliminates repeating groups",
      "2NF removes partial dependencies on part of a composite primary key",
      "3NF removes transitive dependencies where non-key columns depend on other non-key columns",
      "Lossless-join decomposition ensures original rows can be reconstructed via joins",
    ],
    flashcards: [
      {
        id: "db-fc-1",
        front: "What makes a table compliant with First Normal Form (1NF)?",
        back: "Every cell holds a single atomic value with no repeating groups or nested arrays.",
      },
      {
        id: "db-fc-2",
        front: "What dependency is eliminated in Second Normal Form (2NF)?",
        back: "Partial dependencies where a non-key attribute depends on only part of a composite key.",
      },
      {
        id: "db-fc-3",
        front: "What does Third Normal Form (3NF) forbid?",
        back: "Transitive dependencies where a non-key attribute determines another non-key attribute.",
      },
      {
        id: "db-fc-4",
        front: "Why do normalized schemas prevent update anomalies?",
        back: "Each fact is stored in one canonical place, avoiding inconsistent duplicate copies.",
      },
    ],
    questions: [
      {
        id: "db-q1",
        question: "Which rule must every attribute satisfy for a table to be in First Normal Form (1NF)?",
        options: [
          "Each table must have at least two foreign keys",
          "Every column must contain atomic, indivisible values",
          "Every non-key column must be numeric",
          "All indexes must be clustered",
        ],
        answerIndex: 1,
        explanation: "1NF disallows multi-valued attributes and repeating groups in a single cell.",
      },
      {
        id: "db-q2",
        question: "A table with a composite primary key (StudentID, CourseID) stores CourseTitle. Which normal form does this violate?",
        options: [
          "1NF, because titles are text",
          "3NF only, due to indexing",
          "2NF, because CourseTitle partially depends only on CourseID",
          "BCNF, because CourseTitle is unique",
        ],
        answerIndex: 2,
        explanation: "CourseTitle depends on only part of the composite key, which is a partial dependency violating 2NF.",
      },
      {
        id: "db-q3",
        question: "Which dependency does Third Normal Form (3NF) specifically eliminate?",
        options: [
          "Transitive dependencies among non-key attributes",
          "Foreign key references between tables",
          "Surrogate auto-increment primary keys",
          "One-to-many entity relationships",
        ],
        answerIndex: 0,
        explanation: "In 3NF, non-key attributes must depend directly on the key, not through another non-key column.",
      },
      {
        id: "db-q4",
        question: "What problem occurs when updating a duplicated city name fails on one row of an unnormalized table?",
        options: [
          "Deadlock starvation",
          "Buffer overflow",
          "Cartesian explosion",
          "An update anomaly leaving contradictory data",
        ],
        answerIndex: 3,
        explanation: "Storing the same fact in multiple rows risks partial updates and inconsistent records.",
      },
      {
        id: "db-q5",
        question: "What property ensures splitting a relation into smaller tables does not create spurious rows on join?",
        options: [
          "Lossy compression",
          "Lossless-join decomposition",
          "Denormalization",
          "Two-phase locking",
        ],
        answerIndex: 1,
        explanation: "Lossless-join decomposition guarantees the original relation is recovered exactly when joined.",
      },
    ],
    daysAgo: 2,
  },
  {
    slug: "demo-net",
    title: "Computer Networks - OSI Model",
    content:
      "The OSI model divides network communication into seven layered responsibilities: Physical, Data Link, Network, Transport, Session, Presentation, and Application. The Data Link layer handles framing and MAC addressing, the Network layer handles IP routing across subnets, and the Transport layer delivers end-to-end reliability via TCP or fast datagrams via UDP.",
    summary:
      "The OSI model separates communication into physical, data link, network, transport, session, presentation, and application layers. This layered abstraction lets engineers swap protocols independently and isolate network troubleshooting boundaries.",
    keyPoints: [
      "Layer 2 (Data Link) manages MAC addresses, frames, and local switching",
      "Layer 3 (Network) performs logical IP addressing and packet routing",
      "Layer 4 (Transport) provides end-to-end segments with TCP reliability or UDP speed",
      "Layer 6 (Presentation) handles encryption, compression, and data encoding",
    ],
    flashcards: [
      {
        id: "net-fc-1",
        front: "Which OSI layer handles MAC addresses and Ethernet frames?",
        back: "Layer 2 — the Data Link layer.",
      },
      {
        id: "net-fc-2",
        front: "What is the main responsibility of the Network layer (Layer 3)?",
        back: "Logical IP addressing and routing packets across interconnected networks.",
      },
      {
        id: "net-fc-3",
        front: "How do TCP and UDP differ at the Transport layer?",
        back: "TCP ensures ordered, acknowledged delivery, whereas UDP minimizes overhead without delivery guarantees.",
      },
      {
        id: "net-fc-4",
        front: "Which OSI layer handles encryption and data format translation?",
        back: "Layer 6 — the Presentation layer.",
      },
    ],
    questions: [
      {
        id: "net-q1",
        question: "Which OSI layer is responsible for logical IP addressing and routing packets between networks?",
        options: [
          "Physical Layer (Layer 1)",
          "Data Link Layer (Layer 2)",
          "Network Layer (Layer 3)",
          "Session Layer (Layer 5)",
        ],
        answerIndex: 2,
        explanation: "Routers operate at Layer 3 using IP addresses to forward packets across subnets.",
      },
      {
        id: "net-q2",
        question: "Where do MAC addresses and Ethernet switches primarily operate?",
        options: [
          "Data Link Layer (Layer 2)",
          "Transport Layer (Layer 4)",
          "Presentation Layer (Layer 6)",
          "Application Layer (Layer 7)",
        ],
        answerIndex: 0,
        explanation: "Switches inspect Layer 2 MAC addresses to forward frames within a local network segment.",
      },
      {
        id: "net-q3",
        question: "Which Transport-layer protocol guarantees ordered, retransmitted byte-stream delivery?",
        options: ["ARP", "ICMP", "UDP", "TCP"],
        answerIndex: 3,
        explanation: "TCP uses sequence numbers, acknowledgments, and congestion control to guarantee reliable delivery.",
      },
      {
        id: "net-q4",
        question: "What function belongs to the Presentation layer (Layer 6)?",
        options: [
          "Signaling electrical voltages on copper cable",
          "Encryption, compression, and character encoding",
          "Port-based multiplexing",
          "BGP autonomous system routing",
        ],
        answerIndex: 1,
        explanation: "Layer 6 translates, compresses, and encrypts data so applications interpret payloads consistently.",
      },
      {
        id: "net-q5",
        question: "Why does the OSI model encapsulate headers down the stack before transmission?",
        options: [
          "To eliminate the need for IP addresses",
          "To force all traffic through a single switch port",
          "So each layer adds only the control data required by its peer layer",
          "To convert optical fiber signals into HTTP cookies",
        ],
        answerIndex: 2,
        explanation: "Encapsulation keeps protocols modular so each layer communicates cleanly with its counterpart.",
      },
    ],
    daysAgo: 4,
  },
  {
    slug: "demo-tree",
    title: "Data Structures - Binary Trees",
    content:
      "Binary trees organize hierarchical data with at most two children per node: left and right. A Binary Search Tree (BST) maintains the invariant that left subtree values are smaller and right subtree values are larger, enabling O(log n) lookup when balanced. Traversals include inorder (sorted output for a BST), preorder, postorder, and level-order breadth-first traversal.",
    summary:
      "Binary trees support recursive algorithms and hierarchical data modeling. Binary search trees keep smaller keys to the left and larger keys to the right, enabling O(log n) lookups when balanced and sorted sequences via inorder traversal.",
    keyPoints: [
      "Every node in a binary tree has at most two children: left and right",
      "A Binary Search Tree places smaller keys left and larger keys right",
      "Inorder traversal (Left-Root-Right) visits BST nodes in ascending sorted order",
      "Unbalanced BSTs degrade to O(n) worst-case lookup, motivating AVL or Red-Black trees",
    ],
    flashcards: [
      {
        id: "tree-fc-1",
        front: "What invariant defines a Binary Search Tree (BST)?",
        back: "All keys in the left subtree are smaller than the node's key, and all keys in the right subtree are larger.",
      },
      {
        id: "tree-fc-2",
        front: "Which traversal outputs BST keys in sorted ascending order?",
        back: "Inorder traversal (Left -> Root -> Right).",
      },
      {
        id: "tree-fc-3",
        front: "What is the time complexity of searching a balanced vs skewed BST?",
        back: "O(log n) in a balanced BST, degrading to O(n) in a completely skewed tree.",
      },
      {
        id: "tree-fc-4",
        front: "Which data structure powers level-order (BFS) tree traversal?",
        back: "A FIFO queue processes nodes level by level from the root downward.",
      },
    ],
    questions: [
      {
        id: "tree-q1",
        question: "Which traversal visits a Binary Search Tree's keys in ascending sorted order?",
        options: [
          "Preorder traversal",
          "Postorder traversal",
          "Inorder traversal",
          "Level-order traversal",
        ],
        answerIndex: 2,
        explanation: "Inorder visits the left subtree, then the current node, then the right subtree—producing sorted output.",
      },
      {
        id: "tree-q2",
        question: "What is the worst-case search complexity of an unbalanced Binary Search Tree with n nodes?",
        options: ["O(1)", "O(n)", "O(log n)", "O(n log n)"],
        answerIndex: 1,
        explanation: "Inserting sorted keys into a naive BST forms a linked-list chain of height n.",
      },
      {
        id: "tree-q3",
        question: "Which auxiliary structure is standard for iterative level-order traversal?",
        options: [
          "A FIFO Queue",
          "A Min-Heap",
          "A Hash Set only",
          "A Doubly Linked Tail Pointer",
        ],
        answerIndex: 0,
        explanation: "A queue ensures all nodes at depth d are visited before any node at depth d + 1.",
      },
      {
        id: "tree-q4",
        question: "In a valid BST, where must a new key smaller than the root and larger than root.left be placed?",
        options: [
          "In the right subtree of the root",
          "Above the root as a new parent",
          "In the right subtree of root.left",
          "As a sibling outside the tree",
        ],
        answerIndex: 2,
        explanation: "Being smaller than root routes left, and being larger than root.left routes into root.left's right subtree.",
      },
      {
        id: "tree-q5",
        question: "Which traversal visits child subtrees before processing the parent node (useful for deleting a tree)?",
        options: [
          "Preorder",
          "Inorder",
          "Breadth-first",
          "Postorder",
        ],
        answerIndex: 3,
        explanation: "Postorder (Left-Right-Root) ensures both children are handled before their parent.",
      },
    ],
    daysAgo: 6,
  },
];

function buildSeedRecords(userId: string): {
  documents: StoredDocument[];
  quizzes: StoredQuiz[];
  results: StoredResult[];
  notifications: StoredNotification[];
} {
  const now = Date.now();
  const documents: StoredDocument[] = [];
  const quizzes: StoredQuiz[] = [];

  for (const tpl of DEMO_TEMPLATES) {
    const docId = `${tpl.slug}-${userId.slice(0, 8)}`;
    const quizId = `quiz-${docId}`;
    documents.push({
      id: docId,
      userId,
      title: tpl.title,
      content: tpl.content,
      summary: tpl.summary,
      keyPoints: tpl.keyPoints,
      flashcards: tpl.flashcards,
      createdAt: new Date(now - tpl.daysAgo * 86400000).toISOString(),
      quizId,
      questionCount: tpl.questions.length,
      estimatedMinutes: 4,
      sourceType: "text",
      generator: "local",
    });
    quizzes.push({
      id: quizId,
      userId,
      documentId: docId,
      questions: tpl.questions,
    });
  }

  // 6 consecutive days ending today so streakDays = 6, trend > 0, and chart shows progress
  const demoAttempts = [
    { daysAgo: 5, docIndex: 3, score: 2, durationSeconds: 95 },
    { daysAgo: 4, docIndex: 2, score: 3, durationSeconds: 82 },
    { daysAgo: 3, docIndex: 1, score: 3, durationSeconds: 74 },
    { daysAgo: 2, docIndex: 0, score: 4, durationSeconds: 68 },
    { daysAgo: 1, docIndex: 2, score: 4, durationSeconds: 61 },
    { daysAgo: 0, docIndex: 0, score: 5, durationSeconds: 54 },
  ];

  const results: StoredResult[] = demoAttempts.map((attempt, index) => {
    const doc = documents[attempt.docIndex];
    return {
      id: `demo-result-${userId.slice(0, 8)}-${index + 1}`,
      userId,
      quizId: doc.quizId,
      documentId: doc.id,
      documentTitle: doc.title,
      score: attempt.score,
      total: doc.questionCount,
      durationSeconds: attempt.durationSeconds,
      takenAt: new Date(now - attempt.daysAgo * 86400000).toISOString(),
    };
  });

  const notifications: StoredNotification[] = [
    {
      id: `notif-${randomUUID()}`,
      userId,
      title: "Sample study library loaded",
      body: "4 Computer Science study guides and 6 practice attempts are ready to explore.",
      createdAt: new Date(now).toISOString(),
      read: false,
    },
  ];

  return { documents, quizzes, results, notifications };
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const normalized = email.trim().toLowerCase();
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    return db.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  });
}

export async function findUserById(userId: string): Promise<User | null> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const user = db.users.find((u) => u.id === userId);
    return user ? toPublicUser(user) : null;
  });
}

export async function findStoredUserById(userId: string): Promise<StoredUser | null> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    return db.users.find((u) => u.id === userId) ?? null;
  });
}

export async function ensureDemoUser(): Promise<User> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const existing = db.users.find((u) => u.email.toLowerCase() === DEMO_EMAIL);
    if (existing) {
      return toPublicUser(existing);
    }

    const { hash, salt } = hashPassword(DEMO_PASSWORD);
    const user: StoredUser = {
      id: DEMO_USER_ID,
      name: "Demo Student",
      email: DEMO_EMAIL,
      notificationsEnabled: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };
    const seeded = buildSeedRecords(user.id);
    db.users.push(user);
    db.documents.push(...seeded.documents);
    db.quizzes.push(...seeded.quizzes);
    db.results.push(...seeded.results);
    db.notifications.push(...seeded.notifications);
    await writeDbUnsafe(db);
    return toPublicUser(user);
  });
}

/**
 * Rehydrates an authenticated session user when running on ephemeral/serverless storage.
 */
export async function ensureSessionUserExists(claims: {
  userId: string;
  email?: string;
  name?: string;
}): Promise<User | null> {
  const existing = await findUserById(claims.userId);
  if (existing) return existing;

  if (claims.userId === DEMO_USER_ID || claims.email?.toLowerCase() === DEMO_EMAIL) {
    return ensureDemoUser();
  }

  if (!claims.email) return null;

  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const recheck = db.users.find((u) => u.id === claims.userId);
    if (recheck) return toPublicUser(recheck);

    const { hash, salt } = hashPassword(randomBytes(16).toString("hex"));
    const restored: StoredUser = {
      id: claims.userId,
      name: claims.name || claims.email!.split("@")[0] || "Student",
      email: claims.email!.toLowerCase(),
      notificationsEnabled: true,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      passwordSalt: salt,
    };
    db.users.push(restored);
    await writeDbUnsafe(db);
    return toPublicUser(restored);
  });
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  seedSampleData?: boolean;
}): Promise<User> {
  const normalizedEmail = input.email.trim().toLowerCase();
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error("An account with this email already exists.");
    }
    const user: StoredUser = {
      id: `user-${randomUUID()}`,
      name: input.name.trim(),
      email: normalizedEmail,
      notificationsEnabled: true,
      createdAt: new Date().toISOString(),
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
    };
    db.users.push(user);

    if (input.seedSampleData) {
      const seeded = buildSeedRecords(user.id);
      db.documents.push(...seeded.documents);
      db.quizzes.push(...seeded.quizzes);
      db.results.push(...seeded.results);
      db.notifications.push(...seeded.notifications);
    } else {
      db.notifications.push({
        id: `notif-${randomUUID()}`,
        userId: user.id,
        title: "Welcome to StudyAI",
        body: "Upload a PDF or paste lecture notes to create your first study guide.",
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    await writeDbUnsafe(db);
    return toPublicUser(user);
  });
}

export async function updateUser(
  userId: string,
  updates: {
    name?: string;
    notificationsEnabled?: boolean;
    passwordHash?: string;
    passwordSalt?: string;
  },
): Promise<User | null> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;

    if (typeof updates.name === "string" && updates.name.trim()) {
      user.name = updates.name.trim();
    }
    if (typeof updates.notificationsEnabled === "boolean") {
      user.notificationsEnabled = updates.notificationsEnabled;
    }
    if (updates.passwordHash && updates.passwordSalt) {
      user.passwordHash = updates.passwordHash;
      user.passwordSalt = updates.passwordSalt;
    }

    await writeDbUnsafe(db);
    return toPublicUser(user);
  });
}

export async function deleteUser(userId: string): Promise<boolean> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const before = db.users.length;
    db.users = db.users.filter((u) => u.id !== userId);
    if (db.users.length === before) return false;

    db.documents = db.documents.filter((d) => d.userId !== userId);
    db.quizzes = db.quizzes.filter((q) => q.userId !== userId);
    db.results = db.results.filter((r) => r.userId !== userId);
    db.notifications = db.notifications.filter((n) => n.userId !== userId);
    db.passwordResets = db.passwordResets.filter((p) => p.userId !== userId);
    await writeDbUnsafe(db);
    return true;
  });
}

export async function seedDemoDataForUser(userId: string): Promise<void> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const demoIds = new Set(DEMO_TEMPLATES.map((t) => `${t.slug}-${userId.slice(0, 8)}`));
    const demoQuizIds = new Set(Array.from(demoIds).map((id) => `quiz-${id}`));

    db.documents = db.documents.filter((d) => !(d.userId === userId && demoIds.has(d.id)));
    db.quizzes = db.quizzes.filter((q) => !(q.userId === userId && demoQuizIds.has(q.id)));
    db.results = db.results.filter((r) => !(r.userId === userId && demoQuizIds.has(r.quizId)));

    const seeded = buildSeedRecords(userId);
    db.documents.push(...seeded.documents);
    db.quizzes.push(...seeded.quizzes);
    db.results.push(...seeded.results);
    db.notifications.unshift(...seeded.notifications);
    await writeDbUnsafe(db);
  });
}

export async function clearUserData(userId: string): Promise<void> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    db.documents = db.documents.filter((d) => d.userId !== userId);
    db.quizzes = db.quizzes.filter((q) => q.userId !== userId);
    db.results = db.results.filter((r) => r.userId !== userId);
    db.notifications.unshift({
      id: `notif-${randomUUID()}`,
      userId,
      title: "Workspace cleared",
      body: "All documents, quizzes, and results were removed from your library.",
      createdAt: new Date().toISOString(),
      read: false,
    });
    await writeDbUnsafe(db);
  });
}

function attachLastScores(docs: StoredDocument[], userResults: StoredResult[]): Document[] {
  const latestByQuiz = new Map<string, Result>();
  const sortedResults = userResults
    .slice()
    .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt));

  for (const r of sortedResults) {
    if (!latestByQuiz.has(r.quizId)) {
      latestByQuiz.set(r.quizId, r);
    }
  }

  return docs
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map(({ userId: _userId, ...doc }) => {
      void _userId;
      const latest = latestByQuiz.get(doc.quizId);
      return {
        ...doc,
        lastScorePct: latest ? Math.round((latest.score / latest.total) * 100) : null,
      };
    });
}

export async function getUserDocuments(userId: string, query?: string): Promise<Document[]> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const needle = query?.trim().toLowerCase() ?? "";
    const userDocs = db.documents.filter((d) => {
      if (d.userId !== userId) return false;
      if (!needle) return true;
      return (
        d.title.toLowerCase().includes(needle) ||
        d.summary.toLowerCase().includes(needle) ||
        d.content.toLowerCase().includes(needle) ||
        d.keyPoints.some((kp) => kp.toLowerCase().includes(needle))
      );
    });
    const userResults = db.results.filter((r) => r.userId === userId);
    return attachLastScores(userDocs, userResults);
  });
}

export async function getUserDocumentWithLastResult(
  userId: string,
  docId: string,
): Promise<{ document: Document; lastResult: Result | null } | null> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const found = db.documents.find((d) => d.userId === userId && d.id === docId);
    if (!found) return null;

    const matchingResults = db.results
      .filter((r) => r.userId === userId && r.quizId === found.quizId)
      .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt));

    const latest = matchingResults[0] ?? null;
    const { userId: _userId, ...doc } = found;
    void _userId;

    const lastResult = latest
      ? (() => {
          const { userId: _rUserId, ...rest } = latest;
          void _rUserId;
          return rest;
        })()
      : null;

    return {
      document: {
        ...doc,
        lastScorePct: lastResult ? Math.round((lastResult.score / lastResult.total) * 100) : null,
      },
      lastResult,
    };
  });
}

export async function createUserDocumentWithQuiz(
  userId: string,
  payload: {
    title: string;
    content: string;
    summary: string;
    keyPoints: string[];
    flashcards: Flashcard[];
    questions: Question[];
    estimatedMinutes: number;
    sourceType: "pdf" | "text";
    generator: "gemini" | "openai" | "local";
  },
): Promise<Document> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const docId = `doc-${randomUUID()}`;
    const quizId = `quiz-${docId}`;
    const now = new Date().toISOString();

    const doc: StoredDocument = {
      id: docId,
      userId,
      title: payload.title.trim(),
      content: payload.content,
      summary: payload.summary,
      keyPoints: payload.keyPoints,
      flashcards: payload.flashcards,
      createdAt: now,
      quizId,
      questionCount: payload.questions.length,
      estimatedMinutes: payload.estimatedMinutes,
      sourceType: payload.sourceType,
      generator: payload.generator,
    };

    const quiz: StoredQuiz = {
      id: quizId,
      userId,
      documentId: docId,
      questions: payload.questions,
    };

    db.documents.push(doc);
    db.quizzes.push(quiz);
    db.notifications.unshift({
      id: `notif-${randomUUID()}`,
      userId,
      title: "Study guide ready",
      body: `"${doc.title}" has been summarized with ${doc.flashcards.length} flashcards and ${doc.questionCount} quiz questions.`,
      createdAt: now,
      read: false,
    });

    await writeDbUnsafe(db);
    const { userId: _userId, ...publicDoc } = doc;
    void _userId;
    return { ...publicDoc, lastScorePct: null };
  });
}

export async function deleteUserDocument(userId: string, docId: string): Promise<boolean> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const target = db.documents.find((d) => d.userId === userId && d.id === docId);
    if (!target) return false;

    db.documents = db.documents.filter((d) => !(d.userId === userId && d.id === docId));
    db.quizzes = db.quizzes.filter((q) => !(q.userId === userId && q.id === target.quizId));
    db.results = db.results.filter((r) => !(r.userId === userId && r.quizId === target.quizId));
    await writeDbUnsafe(db);
    return true;
  });
}

export async function getUserQuizWithDocument(
  userId: string,
  quizId: string,
): Promise<{ quiz: Quiz; document: Document } | null> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const quiz = db.quizzes.find((q) => q.userId === userId && q.id === quizId);
    if (!quiz) return null;
    const doc = db.documents.find((d) => d.userId === userId && d.id === quiz.documentId);
    if (!doc) return null;

    const { userId: _qUid, ...publicQuiz } = quiz;
    const { userId: _dUid, ...publicDoc } = doc;
    void _qUid;
    void _dUid;

    return { quiz: publicQuiz, document: publicDoc };
  });
}

export async function recordQuizResult(
  userId: string,
  quizId: string,
  answers: number[],
  durationSeconds: number,
): Promise<Result | null> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const quiz = db.quizzes.find((q) => q.userId === userId && q.id === quizId);
    if (!quiz) return null;
    const doc = db.documents.find((d) => d.userId === userId && d.id === quiz.documentId);
    if (!doc) return null;

    const score = quiz.questions.reduce(
      (sum, question, index) => sum + (answers[index] === question.answerIndex ? 1 : 0),
      0,
    );
    const total = quiz.questions.length;
    const safeDuration = Math.max(1, Math.round(durationSeconds || 1));
    const now = new Date().toISOString();

    const stored: StoredResult = {
      id: `result-${randomUUID()}`,
      userId,
      quizId,
      documentId: doc.id,
      documentTitle: doc.title,
      score,
      total,
      durationSeconds: safeDuration,
      takenAt: now,
    };

    db.results.unshift(stored);
    const pct = Math.round((score / total) * 100);
    db.notifications.unshift({
      id: `notif-${randomUUID()}`,
      userId,
      title: pct >= 70 ? "Great quiz score!" : "Quiz completed",
      body: `You scored ${score}/${total} (${pct}%) on "${doc.title}".`,
      createdAt: now,
      read: false,
    });

    await writeDbUnsafe(db);
    const { userId: _userId, ...publicResult } = stored;
    void _userId;
    return publicResult;
  });
}

export async function getUserResults(userId: string): Promise<Result[]> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    return db.results
      .filter((r) => r.userId === userId)
      .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt))
      .map(({ userId: _userId, ...result }) => {
        void _userId;
        return result;
      });
  });
}

export async function getUserStats(userId: string): Promise<Stats> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const userDocs = db.documents.filter((d) => d.userId === userId);
    const userResults = db.results.filter((r) => r.userId === userId);
    const percentages = userResults.map((r) => (r.score / r.total) * 100);

    return {
      totalDocuments: userDocs.length,
      quizzesTaken: userResults.length,
      averageScore: percentages.length
        ? Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)
        : 0,
      bestScore: percentages.length ? Math.round(Math.max(...percentages)) : 0,
      streakDays: calculateStreakDays(userResults),
    };
  });
}

export async function getUserNotifications(userId: string): Promise<NotificationItem[]> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    return db.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 12)
      .map(({ userId: _userId, ...item }) => {
        void _userId;
        return item;
      });
  });
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    for (const notif of db.notifications) {
      if (notif.userId === userId) {
        notif.read = true;
      }
    }
    await writeDbUnsafe(db);
  });
}

function hashResetToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function createPasswordReset(email: string): Promise<{ token: string } | null> {
  const normalized = email.trim().toLowerCase();
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const user = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) return null;

    const rawToken = randomBytes(24).toString("hex");
    const tokenHash = hashResetToken(rawToken);
    db.passwordResets = db.passwordResets.filter(
      (item) => item.userId !== user.id && item.expiresAt > Date.now(),
    );
    db.passwordResets.push({
      tokenHash,
      userId: user.id,
      expiresAt: Date.now() + 30 * 60 * 1000,
      used: false,
    });
    await writeDbUnsafe(db);
    return { token: rawToken };
  });
}

export async function verifyPasswordResetToken(token: string): Promise<boolean> {
  if (!token) return false;
  const tokenHash = hashResetToken(token);
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const record = db.passwordResets.find((p) => p.tokenHash === tokenHash);
    return Boolean(record && !record.used && record.expiresAt > Date.now());
  });
}

export async function completePasswordReset(
  token: string,
  passwordHash: string,
  passwordSalt: string,
): Promise<boolean> {
  if (!token) return false;
  const tokenHash = hashResetToken(token);
  return withDbLock(async () => {
    const db = await readDbUnsafe();
    const record = db.passwordResets.find((p) => p.tokenHash === tokenHash);
    if (!record || record.used || record.expiresAt <= Date.now()) {
      return false;
    }

    const user = db.users.find((u) => u.id === record.userId);
    if (!user) return false;

    user.passwordHash = passwordHash;
    user.passwordSalt = passwordSalt;
    record.used = true;
    await writeDbUnsafe(db);
    return true;
  });
}
