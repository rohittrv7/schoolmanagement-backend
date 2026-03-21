/**
 * Seed Script — inserts realistic demo data
 * Run: npm run seed
 */
import 'dotenv/config';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

const hash = (pw: string) => bcrypt.hash(pw, 10);

function decryptDbUrl(encrypted: string): string {
  const rawKey = process.env.ENCRYPTION_KEY || 'default_secret_key';
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const parts = encrypted.split(':');
  const iv = Buffer.from(parts.shift()!, 'hex');
  const encText = Buffer.from(parts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let dec = decipher.update(encText, undefined, 'utf8');
  dec += decipher.final('utf8');
  return dec;
}

async function getMasterDb() {
  const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await ds.initialize();
  return ds;
}

async function getTenantDb(url: string) {
  const ds = new DataSource({
    type: 'postgres',
    url,
    ssl: { rejectUnauthorized: false },
    synchronize: false,
  });
  await ds.initialize();
  return ds;
}

// ── seed data ─────────────────────────────────────────────────────────────────
const CLASSES = [
  { className: 'Class 1',  sections: ['A','B'], subjects: ['Math','English','Science','Hindi','EVS'] },
  { className: 'Class 5',  sections: ['A','B','C'], subjects: ['Math','English','Science','Hindi','Social'] },
  { className: 'Class 8',  sections: ['A','B'], subjects: ['Math','English','Science','Hindi','Social','Computer'] },
  { className: 'Class 10', sections: ['A','B','C'], subjects: ['Math','English','Physics','Chemistry','Biology','Hindi'] },
  { className: 'Class 12', sections: ['A','B'], subjects: ['Math','English','Physics','Chemistry','Biology'] },
];

const TEACHERS = [
  { name: 'Rajesh Kumar',  email: 'rajesh@school.com',  phone: '9876543210', subjects: ['Math','Physics'],      classes: ['Class 10','Class 12'], sections: ['A','B'] },
  { name: 'Priya Sharma',  email: 'priya@school.com',   phone: '9876543211', subjects: ['English'],             classes: ['Class 8','Class 10'],  sections: ['A','B','C'] },
  { name: 'Amit Singh',    email: 'amit@school.com',    phone: '9876543212', subjects: ['Science','Chemistry'], classes: ['Class 5','Class 8'],   sections: ['A','B'] },
  { name: 'Sunita Verma',  email: 'sunita@school.com',  phone: '9876543213', subjects: ['Hindi'],               classes: ['Class 1','Class 5'],   sections: ['A','B','C'] },
  { name: 'Vikram Patel',  email: 'vikram@school.com',  phone: '9876543214', subjects: ['Computer','Math'],     classes: ['Class 8','Class 12'],  sections: ['A','B'] },
  { name: 'Meena Joshi',   email: 'meena@school.com',   phone: '9876543215', subjects: ['Biology'],             classes: ['Class 10','Class 12'], sections: ['A','B'] },
];

const STAFF = [
  { name: 'Ramesh Gupta',  email: 'ramesh.staff@school.com', phone: '9876543220', role: 'Accountant',   assignedFeatures: ['FEE','FEE_MANAGEMENT'] },
  { name: 'Kavita Rao',    email: 'kavita.staff@school.com', phone: '9876543221', role: 'Receptionist', assignedFeatures: ['STUDENT','ANNOUNCEMENT'] },
  { name: 'Suresh Nair',   email: 'suresh.staff@school.com', phone: '9876543222', role: 'Librarian',    assignedFeatures: ['LIBRARY'] },
  { name: 'Anita Mishra',  email: 'anita.staff@school.com',  phone: '9876543223', role: 'Clerk',        assignedFeatures: ['STUDENT','CLASS'] },
];

const STUDENTS = [
  { name: 'Aarav Sharma',  rollNo: '001', classId: 'Class 10', section: 'A', email: 'aarav@school.com',   parentPhone: '9800000001', gender: 'Male',   dob: '2009-05-12' },
  { name: 'Diya Patel',    rollNo: '002', classId: 'Class 10', section: 'A', email: 'diya@school.com',    parentPhone: '9800000002', gender: 'Female', dob: '2009-08-22' },
  { name: 'Rohan Verma',   rollNo: '003', classId: 'Class 10', section: 'B', email: 'rohan@school.com',   parentPhone: '9800000003', gender: 'Male',   dob: '2009-03-15' },
  { name: 'Sneha Singh',   rollNo: '004', classId: 'Class 10', section: 'B', email: 'sneha@school.com',   parentPhone: '9800000004', gender: 'Female', dob: '2009-11-30' },
  { name: 'Arjun Kumar',   rollNo: '005', classId: 'Class 12', section: 'A', email: 'arjun@school.com',   parentPhone: '9800000005', gender: 'Male',   dob: '2007-01-18' },
  { name: 'Pooja Gupta',   rollNo: '006', classId: 'Class 12', section: 'A', email: 'pooja@school.com',   parentPhone: '9800000006', gender: 'Female', dob: '2007-06-25' },
  { name: 'Karan Joshi',   rollNo: '007', classId: 'Class 8',  section: 'A', email: 'karan@school.com',   parentPhone: '9800000007', gender: 'Male',   dob: '2011-09-10' },
  { name: 'Ananya Rao',    rollNo: '008', classId: 'Class 8',  section: 'B', email: 'ananya@school.com',  parentPhone: '9800000008', gender: 'Female', dob: '2011-04-05' },
  { name: 'Vivek Mishra',  rollNo: '009', classId: 'Class 5',  section: 'A', email: 'vivek@school.com',   parentPhone: '9800000009', gender: 'Male',   dob: '2014-07-20' },
  { name: 'Riya Nair',     rollNo: '010', classId: 'Class 5',  section: 'B', email: 'riya@school.com',    parentPhone: '9800000010', gender: 'Female', dob: '2014-02-14' },
  { name: 'Harsh Tiwari',  rollNo: '011', classId: 'Class 1',  section: 'A', email: 'harsh@school.com',   parentPhone: '9800000011', gender: 'Male',   dob: '2018-12-01' },
  { name: 'Prachi Dubey',  rollNo: '012', classId: 'Class 1',  section: 'B', email: 'prachi@school.com',  parentPhone: '9800000012', gender: 'Female', dob: '2018-03-28' },
  { name: 'Yash Agarwal',  rollNo: '013', classId: 'Class 10', section: 'C', email: 'yash@school.com',    parentPhone: '9800000013', gender: 'Male',   dob: '2009-10-07' },
  { name: 'Nisha Pandey',  rollNo: '014', classId: 'Class 12', section: 'B', email: 'nisha@school.com',   parentPhone: '9800000014', gender: 'Female', dob: '2007-08-19' },
  { name: 'Rahul Saxena',  rollNo: '015', classId: 'Class 8',  section: 'A', email: 'rahul@school.com',   parentPhone: '9800000015', gender: 'Male',   dob: '2011-06-03' },
];

const ANNOUNCEMENTS = [
  { title: 'Annual Sports Day', message: 'Annual Sports Day will be held on 25th March 2026. All students must participate.', type: 'Event', targetAudience: 'All' },
  { title: 'Mid-Term Exams Schedule', message: 'Mid-term exams start from 10th April 2026. Timetable has been posted on the notice board.', type: 'Exam', targetAudience: 'Students' },
  { title: 'Parent-Teacher Meeting', message: 'PTM scheduled for 5th April 2026 from 10 AM to 2 PM. All parents are requested to attend.', type: 'General', targetAudience: 'All' },
  { title: 'Holiday Notice - Holi', message: 'School will remain closed on 14th March 2026 on account of Holi festival.', type: 'Holiday', targetAudience: 'All' },
  { title: 'Fee Submission Reminder', message: 'Last date for fee submission is 31st March 2026. Late fee of ₹50/day will be charged after due date.', type: 'General', targetAudience: 'Students' },
  { title: 'Science Exhibition', message: 'Inter-school Science Exhibition on 20th April 2026. Students interested in participating should register by 1st April.', type: 'Event', targetAudience: 'Students' },
  { title: 'New Library Books Arrived', message: 'Over 50 new books have been added to the library. Students can borrow from Monday onwards.', type: 'General', targetAudience: 'All' },
  { title: 'Result Declaration', message: 'Annual exam results will be declared on 30th March 2026. Students can check their results online.', type: 'Exam', targetAudience: 'Students' },
];

const FEE_STRUCTURES = [
  {
    name: 'Annual Fee - Class 1-5',
    description: 'Annual fee structure for primary classes',
    academicYear: '2025-2026',
    frequency: 'annual',
    feeTypes: [
      { name: 'Tuition Fee', amount: 15000 },
      { name: 'Development Fee', amount: 3000 },
      { name: 'Library Fee', amount: 1000 },
      { name: 'Sports Fee', amount: 1000 },
    ],
  },
  {
    name: 'Annual Fee - Class 6-10',
    description: 'Annual fee structure for secondary classes',
    academicYear: '2025-2026',
    frequency: 'annual',
    feeTypes: [
      { name: 'Tuition Fee', amount: 22000 },
      { name: 'Development Fee', amount: 4000 },
      { name: 'Library Fee', amount: 1500 },
      { name: 'Sports Fee', amount: 1500 },
      { name: 'Lab Fee', amount: 2000 },
    ],
  },
  {
    name: 'Annual Fee - Class 11-12',
    description: 'Annual fee structure for senior secondary classes',
    academicYear: '2025-2026',
    frequency: 'annual',
    feeTypes: [
      { name: 'Tuition Fee', amount: 28000 },
      { name: 'Development Fee', amount: 5000 },
      { name: 'Library Fee', amount: 2000 },
      { name: 'Sports Fee', amount: 1500 },
      { name: 'Lab Fee', amount: 3500 },
    ],
  },
];

const BOOKS = [
  { title: 'Mathematics Class 10',       author: 'R.D. Sharma',          isbn: 'ISBN001', category: 'Textbook',   publisher: 'Dhanpat Rai',    totalQuantity: 15, availableQuantity: 12 },
  { title: 'Physics NCERT Class 12',     author: 'NCERT',                isbn: 'ISBN002', category: 'Textbook',   publisher: 'NCERT',          totalQuantity: 12, availableQuantity: 10 },
  { title: 'English Literature',         author: 'Various',              isbn: 'ISBN003', category: 'Literature', publisher: 'Oxford',         totalQuantity: 20, availableQuantity: 16 },
  { title: 'Chemistry Class 11',         author: 'P. Bahadur',           isbn: 'ISBN004', category: 'Textbook',   publisher: 'GRB',            totalQuantity: 10, availableQuantity: 8 },
  { title: 'Wings of Fire',              author: 'A.P.J. Abdul Kalam',   isbn: 'ISBN005', category: 'Biography',  publisher: 'Universities Press', totalQuantity: 8, availableQuantity: 6 },
  { title: 'The Alchemist',              author: 'Paulo Coelho',         isbn: 'ISBN006', category: 'Fiction',    publisher: 'HarperCollins',  totalQuantity: 6, availableQuantity: 5 },
  { title: 'Computer Science Class 12',  author: 'Sumita Arora',         isbn: 'ISBN007', category: 'Textbook',   publisher: 'Dhanpat Rai',    totalQuantity: 12, availableQuantity: 9 },
  { title: 'Biology NCERT Class 12',     author: 'NCERT',                isbn: 'ISBN008', category: 'Textbook',   publisher: 'NCERT',          totalQuantity: 10, availableQuantity: 8 },
  { title: 'India After Gandhi',         author: 'Ramachandra Guha',     isbn: 'ISBN009', category: 'History',    publisher: 'Picador',        totalQuantity: 5, availableQuantity: 4 },
  { title: 'The Discovery of India',     author: 'Jawaharlal Nehru',     isbn: 'ISBN010', category: 'History',    publisher: 'Penguin',        totalQuantity: 4, availableQuantity: 3 },
  { title: 'Maths Olympiad Workbook',    author: 'MTG Editorial',        isbn: 'ISBN011', category: 'Reference',  publisher: 'MTG Learning',   totalQuantity: 8, availableQuantity: 7 },
  { title: 'Science NCERT Class 8',      author: 'NCERT',                isbn: 'ISBN012', category: 'Textbook',   publisher: 'NCERT',          totalQuantity: 14, availableQuantity: 11 },
  { title: 'Hindi Vyakaran',             author: 'Kamta Prasad Guru',    isbn: 'ISBN013', category: 'Textbook',   publisher: 'Nagari Pracharini', totalQuantity: 10, availableQuantity: 9 },
  { title: 'Social Science Class 10',    author: 'NCERT',                isbn: 'ISBN014', category: 'Textbook',   publisher: 'NCERT',          totalQuantity: 12, availableQuantity: 10 },
  { title: 'Rich Dad Poor Dad',          author: 'Robert Kiyosaki',      isbn: 'ISBN015', category: 'Finance',    publisher: 'Plata Publishing', totalQuantity: 5, availableQuantity: 4 },
  { title: 'Atomic Habits',             author: 'James Clear',           isbn: 'ISBN016', category: 'Self-Help',  publisher: 'Avery',          totalQuantity: 4, availableQuantity: 3 },
  { title: 'The Diary of a Young Girl', author: 'Anne Frank',            isbn: 'ISBN017', category: 'Biography',  publisher: 'Bantam',         totalQuantity: 6, availableQuantity: 5 },
  { title: 'Godan',                     author: 'Munshi Premchand',      isbn: 'ISBN018', category: 'Fiction',    publisher: 'Rajkamal',       totalQuantity: 7, availableQuantity: 6 },
  { title: 'Physics HC Verma Vol 1',    author: 'H.C. Verma',            isbn: 'ISBN019', category: 'Reference',  publisher: 'Bharati Bhawan', totalQuantity: 10, availableQuantity: 8 },
  { title: 'English Grammar in Use',    author: 'Raymond Murphy',        isbn: 'ISBN020', category: 'Reference',  publisher: 'Cambridge',      totalQuantity: 8, availableQuantity: 7 },
];

// ── main ──────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🌱 Connecting to master DB...');
  const masterDb = await getMasterDb();

  // ── SUPER ADMIN (master DB) ─────────────────────────────────────────────────
  console.log('👑 Seeding super admin...');
  const existingSA = await masterDb.query(`SELECT id FROM super_admins LIMIT 1`);
  if (existingSA.length === 0) {
    const saPw = await hash('SuperAdmin@123');
    await masterDb.query(
      `INSERT INTO super_admins ("fullName", email, password) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING`,
      ['Super Administrator', 'superadmin@schoolplatform.com', saPw]
    );
    console.log('   ✓ Super admin created (superadmin@schoolplatform.com / SuperAdmin@123)');
  } else {
    console.log('   ℹ Super admin already exists, skipping');
  }

  // Get first active school
  const schools = await masterDb.query(
    `SELECT id, "schoolCode", "schoolName" as name, email, "dbUrl" FROM schools WHERE status = 'active' LIMIT 1`
  );
  if (schools.length === 0) {
    console.error('❌ No active school found. Create a school first via super-admin.');
    process.exit(1);
  }

  const school = schools[0];
  const tenantDbUrl = decryptDbUrl(school.dbUrl);
  console.log(`✅ Found school: ${school.name} (${school.schoolCode})`);
  console.log(`📡 Connecting to tenant DB...`);

  const db = await getTenantDb(tenantDbUrl);
  const schoolId = school.id;
  const pw = await hash('Password@123');

  // ── 1. Classes ──────────────────────────────────────────────────────────────
  console.log('📚 Seeding classes...');
  // Remove duplicate classes — keep the oldest row per className
  await db.query(`
    DELETE FROM classes
    WHERE id NOT IN (
      SELECT id FROM (
        SELECT id, ROW_NUMBER() OVER (PARTITION BY "className" ORDER BY "createdAt" ASC) AS rn
        FROM classes
      ) sub
      WHERE rn = 1
    )
  `);
  for (const cls of CLASSES) {
    const existing = await db.query(`SELECT id FROM classes WHERE "className" = $1 LIMIT 1`, [cls.className]);
    if (existing.length > 0) {
      // Update sections/subjects as comma-separated (TypeORM simple-array format)
      await db.query(
        `UPDATE classes SET sections = $1, subjects = $2 WHERE "className" = $3`,
        [cls.sections.join(','), cls.subjects.join(','), cls.className]
      );
    } else {
      await db.query(
        `INSERT INTO classes ("className", sections, subjects, status) VALUES ($1, $2, $3, 'active')`,
        [cls.className, cls.sections.join(','), cls.subjects.join(',')]
      );
    }
  }
  console.log(`   ✓ ${CLASSES.length} classes`);

  // ── 2. Teachers ─────────────────────────────────────────────────────────────
  console.log('👩‍🏫 Seeding teachers...');
  for (const t of TEACHERS) {
    await db.query(
      `INSERT INTO teachers (name, email, password, phone, subjects, classes, sections, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active') ON CONFLICT (email) DO NOTHING`,
      [t.name, t.email, pw, t.phone, t.subjects, t.classes, t.sections]
    );
  }
  console.log(`   ✓ ${TEACHERS.length} teachers`);

  // ── 3. Staff ────────────────────────────────────────────────────────────────
  console.log('👷 Seeding staff...');
  for (const s of STAFF) {
    await db.query(
      `INSERT INTO staffs (name, email, password, phone, role, "assignedFeatures", status)
       VALUES ($1, $2, $3, $4, $5, $6, 'active') ON CONFLICT (email) DO NOTHING`,
      [s.name, s.email, pw, s.phone, s.role, s.assignedFeatures]
    );
  }
  console.log(`   ✓ ${STAFF.length} staff`);

  // ── 4. Students ─────────────────────────────────────────────────────────────
  console.log('🎒 Seeding students...');
  for (const s of STUDENTS) {
    await db.query(
      `INSERT INTO students (name, "rollNo", "classId", section, email, password, "parentPhone", gender, "dateOfBirth", status, "linkedAccounts", "allowAccountLinking")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', '[]', true) ON CONFLICT (email) DO NOTHING`,
      [s.name, s.rollNo, s.classId, s.section, s.email, pw, s.parentPhone, s.gender, s.dob]
    );
  }
  console.log(`   ✓ ${STUDENTS.length} students`);

  // ── 5. Announcements ────────────────────────────────────────────────────────
  console.log('📢 Seeding announcements...');
  // Clear old ones first to avoid duplicates on re-run
  await db.query(`DELETE FROM announcements WHERE title = ANY($1)`, [ANNOUNCEMENTS.map(a => a.title)]);
  for (const a of ANNOUNCEMENTS) {
    await db.query(
      `INSERT INTO announcements (title, message, type, "targetAudience", status) VALUES ($1, $2, $3, $4, 'active')`,
      [a.title, a.message, a.type, a.targetAudience]
    );
  }
  console.log(`   ✓ ${ANNOUNCEMENTS.length} announcements`);

  // ── 6. Fee Structures ───────────────────────────────────────────────────────
  console.log('💰 Seeding fee structures...');
  for (const fs of FEE_STRUCTURES) {
    const total = fs.feeTypes.reduce((s, f) => s + f.amount, 0);
    const existing = await db.query(`SELECT id FROM fee_structures WHERE name = $1 LIMIT 1`, [fs.name]);
    if (existing.length === 0) {
      await db.query(
        `INSERT INTO fee_structures (name, description, "schoolId", "academicYear", frequency, "feeTypes", "totalAmount", "isActive")
         VALUES ($1, $2, $3, $4, $5, $6, $7, true)`,
        [fs.name, fs.description, schoolId, fs.academicYear, fs.frequency, JSON.stringify(fs.feeTypes), total]
      );
    }
  }
  console.log(`   ✓ ${FEE_STRUCTURES.length} fee structures`);

  // ── 7. Fee Records + Payment Submissions (approval flow) ────────────────────
  console.log('🧾 Seeding fee records & payment submissions...');
  const feeStructureRows = await db.query(`SELECT id, "totalAmount" FROM fee_structures ORDER BY "createdAt" LIMIT 3`);
  const studentRows = await db.query(`SELECT id, "classId", name FROM students ORDER BY "createdAt" LIMIT 15`);

  // Tiny 1x1 green pixel PNG as base64 — used as placeholder payment proof
  const PROOF_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  // Reset all fee records and submissions for a clean slate
  // This ensures dashboard shows ₹0 collected until admin approves payments
  await db.query(`DELETE FROM payment_submissions`);
  await db.query(`DELETE FROM fee_records`);
  console.log('   ✓ Cleared old fee records & submissions for clean reset');

  let feeCount = 0;
  let submissionCount = 0;

  for (const student of studentRows) {
    let fsRow = feeStructureRows[0];
    if (['Class 8', 'Class 10'].includes(student.classId)) fsRow = feeStructureRows[1] || feeStructureRows[0];
    if (['Class 12'].includes(student.classId)) fsRow = feeStructureRows[2] || feeStructureRows[0];
    if (!fsRow) continue;

    const totalAmount = parseFloat(fsRow.totalAmount);
    // All fee records start as 'pending' with paidAmount = 0
    // Admin must approve payment_submissions to update these
    const lateFee = feeCount % 4 === 3 ? 150 : 0; // every 4th student gets a late fee

    const frResult = await db.query(
      `INSERT INTO fee_records ("studentId", "schoolId", "feeStructureId", "totalAmount", "paidAmount", "discountAmount", "lateFeeAmount", "dueDate", status, "academicYear", term)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending', '2025-2026', 'Term 1') RETURNING id`,
      [student.id, schoolId, fsRow.id, totalAmount, 0, 0, lateFee, '2026-03-31']
    );
    feeCount++;

    // Add payment submissions as PENDING — admin must approve them
    // Vary submission amounts to make the data realistic
    const submissionOptions = [
      { amount: totalAmount, notes: `Full payment - UPI Ref: TXN${Date.now().toString().slice(-8)} - ${student.name}` },
      { amount: totalAmount * 0.5, notes: `Partial payment (50%) - UPI Ref: TXN${Date.now().toString().slice(-8)} - ${student.name}` },
      null, // no submission yet (pending students)
      { amount: totalAmount * 0.3, notes: `Partial payment (30%) - UPI Ref: TXN${Date.now().toString().slice(-8)} - ${student.name}` },
    ];
    const submissionOption = submissionOptions[feeCount % submissionOptions.length];

    if (submissionOption) {
      await db.query(
        `INSERT INTO payment_submissions ("feeRecordId", "studentId", "schoolId", amount, "lateFeeAmount", "paymentProofUrl", status, notes)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7)`,
        [frResult[0].id, student.id, schoolId, submissionOption.amount, 0, PROOF_BASE64, submissionOption.notes]
      );
      submissionCount++;
    }
  }
  console.log(`   ✓ ${feeCount} fee records, ${submissionCount} payment submissions`);

  // ── 8. Library Books ────────────────────────────────────────────────────────
  console.log('📖 Seeding library books...');
  const tableCheck = await db.query(
    `SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'books') as exists`
  );
  if (tableCheck[0].exists) {
    for (const b of BOOKS) {
      await db.query(
        `INSERT INTO books (title, author, isbn, category, publisher, "totalQuantity", "availableQuantity", "schoolId", status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active') ON CONFLICT (isbn) DO NOTHING`,
        [b.title, b.author, b.isbn, b.category, b.publisher, b.totalQuantity, b.availableQuantity, schoolId]
      );
    }
    console.log(`   ✓ ${BOOKS.length} books`);

    // ── 8b. Book Issues (active borrows) ──────────────────────────────────────
    console.log('📤 Seeding book issues...');
    const bookRows = await db.query(`SELECT id FROM books LIMIT 10`);
    const issueStudents = await db.query(`SELECT id FROM students LIMIT 6`);
    const staffForIssue = await db.query(`SELECT id FROM staffs LIMIT 1`);
    const issuedById = staffForIssue[0]?.id || null;
    let issueCount = 0;

    const issueData = [
      { studentIdx: 0, bookIdx: 0, issueDate: '2026-02-15', dueDate: '2026-03-01', status: 'returned' },
      { studentIdx: 1, bookIdx: 1, issueDate: '2026-02-20', dueDate: '2026-03-06', status: 'returned' },
      { studentIdx: 2, bookIdx: 2, issueDate: '2026-03-01', dueDate: '2026-03-15', status: 'active' },
      { studentIdx: 3, bookIdx: 3, issueDate: '2026-03-05', dueDate: '2026-03-19', status: 'active' },
      { studentIdx: 4, bookIdx: 4, issueDate: '2026-02-10', dueDate: '2026-02-24', status: 'overdue' },
      { studentIdx: 5, bookIdx: 5, issueDate: '2026-03-10', dueDate: '2026-03-24', status: 'active' },
      { studentIdx: 0, bookIdx: 6, issueDate: '2026-03-12', dueDate: '2026-03-26', status: 'active' },
      { studentIdx: 1, bookIdx: 7, issueDate: '2026-02-05', dueDate: '2026-02-19', status: 'overdue' },
    ];

    const issueIds: string[] = [];
    for (const issue of issueData) {
      const student = issueStudents[issue.studentIdx];
      const book = bookRows[issue.bookIdx];
      if (!student || !book) continue;

      const returnDate = issue.status === 'returned' ? issue.dueDate : null;
      const result = await db.query(
        `INSERT INTO book_issues ("bookId", "studentId", "schoolId", "issueDate", "dueDate", "returnDate", status, "issuedBy")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [book.id, student.id, schoolId, issue.issueDate, issue.dueDate, returnDate, issue.status, issuedById]
      );
      issueIds.push(result[0].id);
      issueCount++;
    }
    console.log(`   ✓ ${issueCount} book issues`);

    // ── 8c. Book Returns ──────────────────────────────────────────────────────
    console.log('📥 Seeding book returns...');
    let returnCount = 0;
    for (let i = 0; i < issueData.length; i++) {
      if (issueData[i].status === 'returned' && issueIds[i]) {
        await db.query(
          `INSERT INTO book_returns ("bookIssueId", "returnDate", condition, "lateFine", "damageFine", "returnedTo")
           VALUES ($1, $2, 'good', 0, 0, $3)`,
          [issueIds[i], issueData[i].dueDate, issuedById]
        );
        returnCount++;
      }
    }
    console.log(`   ✓ ${returnCount} book returns`);

    // ── 8d. Library Fines (for overdue) ───────────────────────────────────────
    console.log('💸 Seeding library fines...');
    let fineCount = 0;
    for (let i = 0; i < issueData.length; i++) {
      if (issueData[i].status === 'overdue' && issueIds[i]) {
        const student = issueStudents[issueData[i].studentIdx];
        if (!student) continue;
        await db.query(
          `INSERT INTO library_fines ("studentId", "schoolId", "bookIssueId", amount, reason, status)
           VALUES ($1, $2, $3, $4, 'late_return', 'pending')`,
          [student.id, schoolId, issueIds[i], 50]
        );
        fineCount++;
      }
    }
    console.log(`   ✓ ${fineCount} library fines`);

    // ── 8e. Book Reservations ─────────────────────────────────────────────────
    console.log('🔖 Seeding book reservations...');
    const reserveStudents = await db.query(`SELECT id FROM students OFFSET 5 LIMIT 3`);
    const reserveBooks = await db.query(`SELECT id FROM books OFFSET 2 LIMIT 3`);
    let reserveCount = 0;
    for (let i = 0; i < Math.min(reserveStudents.length, reserveBooks.length); i++) {
      await db.query(
        `INSERT INTO book_reservations ("bookId", "studentId", "schoolId", "queuePosition", status)
         VALUES ($1, $2, $3, $4, 'active')`,
        [reserveBooks[i].id, reserveStudents[i].id, schoolId, i + 1]
      );
      reserveCount++;
    }
    console.log(`   ✓ ${reserveCount} reservations`);
  } else {
    console.log('   ⚠ books table not found, skipping library seed');
  }

  // ── 9. Schedules ────────────────────────────────────────────────────────────
  console.log('🗓 Seeding schedules...');
  const teacherRows = await db.query(`SELECT id, name FROM teachers LIMIT 6`);
  const scheduleData = [
    { classId: 'Class 10', section: 'A', subject: 'Math',     day: 'Monday',    start: '08:00', end: '09:00', room: 'Room 101', teacherIdx: 0 },
    { classId: 'Class 10', section: 'A', subject: 'English',  day: 'Monday',    start: '09:00', end: '10:00', room: 'Room 101', teacherIdx: 1 },
    { classId: 'Class 10', section: 'A', subject: 'Physics',  day: 'Tuesday',   start: '08:00', end: '09:00', room: 'Room 102', teacherIdx: 0 },
    { classId: 'Class 10', section: 'A', subject: 'Chemistry',day: 'Tuesday',   start: '09:00', end: '10:00', room: 'Room 103', teacherIdx: 2 },
    { classId: 'Class 10', section: 'B', subject: 'Math',     day: 'Wednesday', start: '08:00', end: '09:00', room: 'Room 201', teacherIdx: 3 },
    { classId: 'Class 12', section: 'A', subject: 'Physics',  day: 'Monday',    start: '10:15', end: '11:15', room: 'Room 301', teacherIdx: 4 },
    { classId: 'Class 12', section: 'A', subject: 'Math',     day: 'Tuesday',   start: '10:15', end: '11:15', room: 'Room 302', teacherIdx: 5 },
    { classId: 'Class 8',  section: 'A', subject: 'Science',  day: 'Wednesday', start: '09:00', end: '10:00', room: 'Room 202', teacherIdx: 2 },
    { classId: 'Class 8',  section: 'A', subject: 'Computer', day: 'Thursday',  start: '11:15', end: '12:15', room: 'Lab 1',    teacherIdx: 4 },
    { classId: 'Class 5',  section: 'A', subject: 'Math',     day: 'Friday',    start: '08:00', end: '09:00', room: 'Room 105', teacherIdx: 3 },
  ];

  // Clear old schedules to avoid duplicates on re-run
  await db.query(`DELETE FROM schedules`);
  let scheduleCount = 0;
  for (const s of scheduleData) {
    const teacher = teacherRows[s.teacherIdx];
    if (!teacher) continue;
    // Only 09:00 start slots can mark attendance — all others blocked
    const canMarkAttendance = s.start === '09:00';
    await db.query(
      `INSERT INTO schedules ("teacherId", "classId", section, subject, "dayOfWeek", "startTime", "endTime", "roomNumber", status, "canMarkAttendance")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active', $9)`,
      [teacher.id, s.classId, s.section, s.subject, s.day, s.start, s.end, s.room, canMarkAttendance]
    );
    scheduleCount++;
  }
  console.log(`   ✓ ${scheduleCount} schedule entries`);

  await db.destroy();
  await masterDb.destroy();

  console.log('\n✅ Seed complete!');
  console.log('═══════════════════════════════════════════');
  console.log(`School      : ${school.name} (${school.schoolCode})`);
  console.log(`Admin Email : ${school.email}`);
  console.log(`All passwords: Password@123`);
  console.log('───────────────────────────────────────────');
  console.log('Super Admin : superadmin@schoolplatform.com');
  console.log('Super Admin Password: SuperAdmin@123');
  console.log('═══════════════════════════════════════════');
}

main().catch((err) => { console.error('❌ Seed failed:', err); process.exit(1); });
