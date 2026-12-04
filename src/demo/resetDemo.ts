import bcrypt from 'bcryptjs';
import { ConductRating, Prisma, SubjectType, TestType } from '@prisma/client';
import type { Subject, SubjectClass, TestSubject } from '@prisma/client';
import prisma from '../lib/prisma.js';
import { env } from '../lib/env.js';

// The public demo's sample school: invented names, an invented school, nothing real.
// resetDemo() wipes the school's tables and writes this back. Because that is destructive,
// it refuses to run unless DEMO_MODE=true AND the database holds nothing but this sample
// school, so a mistake can never point it at the real school's data.

export const DEMO_RESET_EVERY_MS = 6 * 60 * 60 * 1000;

const DEMO_SCHOOL = {
  name: 'Demo Academy of Science',
  address: '12 Sample Road, Example City',
  phone: '+00 000 0000000',
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const FIRST_NAMES = [
  'Ayaan',
  'Zara',
  'Hamza',
  'Maryam',
  'Bilal',
  'Hira',
  'Saad',
  'Areeba',
  'Daniyal',
  'Noor',
  'Usman',
  'Fatima',
  'Rayyan',
  'Ayesha',
  'Taha',
  'Iqra',
  'Haris',
  'Laiba',
  'Zain',
  'Sana',
  'Ibrahim',
  'Mahnoor',
  'Hassan',
  'Eman',
  'Faizan',
  'Rida',
  'Talha',
  'Amna',
  'Shahzaib',
  'Kinza',
];
const LAST_NAMES = ['Khan', 'Ahmed', 'Malik', 'Raza', 'Siddiqui', 'Butt', 'Sheikh', 'Qureshi', 'Mirza', 'Chaudhry'];
const FATHER_NAMES = ['Imran', 'Kamran', 'Nadeem', 'Tariq', 'Shahid', 'Adnan', 'Rashid', 'Waqas', 'Naveed', 'Irfan'];

// Subject names, their usual maximum on a monthly test, and whether every student takes them
const SUBJECTS: { name: string; max: number; type: SubjectType }[] = [
  { name: 'English', max: 50, type: SubjectType.COMPULSORY },
  { name: 'Urdu', max: 50, type: SubjectType.COMPULSORY },
  { name: 'Mathematics', max: 50, type: SubjectType.COMPULSORY },
  { name: 'Science', max: 50, type: SubjectType.COMPULSORY },
  { name: 'Islamiat', max: 25, type: SubjectType.COMPULSORY },
  { name: 'Computer Science', max: 25, type: SubjectType.ELECTIVE },
  { name: 'Drawing', max: 25, type: SubjectType.ELECTIVE },
];

const GRADES = [
  { grade: 'A+', minPercentage: 80, maxPercentage: 100, remarks: 'Excellent work. Keep it up.' },
  { grade: 'A', minPercentage: 70, maxPercentage: 79.99, remarks: 'Very good work. Aim a little higher.' },
  { grade: 'B', minPercentage: 60, maxPercentage: 69.99, remarks: 'Good work. Steady effort will lift the grade.' },
  { grade: 'C', minPercentage: 50, maxPercentage: 59.99, remarks: 'Fair work. More practice is needed.' },
  { grade: 'D', minPercentage: 40, maxPercentage: 49.99, remarks: 'Weak work. Needs close attention.' },
  { grade: 'F', minPercentage: 0, maxPercentage: 39.99, remarks: 'Did not pass. Needs serious attention.' },
];

// The same numbers every time, so the demo always looks the same
const seeded = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const utcDay = (date: Date) => new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 86400000);

const RATINGS: ConductRating[] = [
  ConductRating.EXCELLENT,
  ConductRating.EXCELLENT,
  ConductRating.VERY_GOOD,
  ConductRating.VERY_GOOD,
  ConductRating.GOOD,
  ConductRating.SATISFACTORY,
];

type Tx = Prisma.TransactionClient;

const wipe = async (tx: Tx) => {
  await tx.studentScore.deleteMany();
  await tx.studentConduct.deleteMany();
  await tx.studentSubject.deleteMany();
  await tx.testSubject.deleteMany();
  await tx.test.deleteMany();
  await tx.subjectClass.deleteMany();
  await tx.subject.deleteMany();
  await tx.student.deleteMany();
  await tx.class.deleteMany();
  await tx.gradeScale.deleteMany();
  await tx.institute.deleteMany();
  await tx.passwordResetToken.deleteMany();
};

const writeAdmin = async (tx: Tx) => {
  const passwordHash = await bcrypt.hash(env.adminPassword as string, 10);
  const existing = await tx.user.findFirst({ select: { id: true } });
  const data = { email: env.adminEmail as string, passwordHash, name: 'Demo Admin' };
  if (existing) await tx.user.update({ where: { id: existing.id }, data });
  else await tx.user.create({ data });
};

const writeSchool = async (tx: Tx) => {
  const today = new Date();
  // About ten months back, so the year's session tests all sit in the past
  const back = addDays(today, -300);
  const yearStart = new Date(Date.UTC(back.getFullYear(), back.getMonth(), 1));

  await tx.institute.create({ data: { ...DEMO_SCHOOL, schoolYearStartDate: yearStart } });
  await tx.gradeScale.createMany({ data: GRADES });

  const subjects: Subject[] = [];
  for (const s of SUBJECTS) {
    subjects.push(await tx.subject.create({ data: { name: s.name, maxMarks: s.max, subjectType: s.type } }));
  }

  // The last three months: the first two are complete, the current one is partly entered so
  // the dashboard has something to ask for
  const monthly = [2, 1, 0].map((back) => {
    const d = new Date(today.getFullYear(), today.getMonth() - back, 1);
    return { month: d.getMonth() + 1, year: d.getFullYear(), filled: back > 0 };
  });

  // Ten session tests, 25 days apart
  const sessionDates = Array.from({ length: 10 }, (_, i) => addDays(yearStart, 7 + i * 25));

  const classes = [
    { name: 'Grade 10', students: 20, withSession: true, offset: 0, currentMonthFilled: 14 },
    { name: 'Grade 9', students: 10, withSession: false, offset: 20, currentMonthFilled: 6 },
  ];

  for (const [classIndex, spec] of classes.entries()) {
    const rand = seeded(1000 + classIndex);
    const cls = await tx.class.create({ data: { name: spec.name } });

    const subjectClasses: SubjectClass[] = [];
    for (const subject of subjects) {
      subjectClasses.push(await tx.subjectClass.create({ data: { classId: cls.id, subjectId: subject.id } }));
    }

    // Students, each with a steady ability so their marks look like a real child's
    await tx.student.createMany({
      data: Array.from({ length: spec.students }, (_, i) => {
        const n = spec.offset + i;
        return {
          firstName: FIRST_NAMES[n % FIRST_NAMES.length],
          lastName: LAST_NAMES[(n * 3) % LAST_NAMES.length],
          fatherName: FATHER_NAMES[(n * 7) % FATHER_NAMES.length],
          rollNumber: String(i + 1),
          classId: cls.id,
          classSince: yearStart,
        };
      }),
    });
    const students = await tx.student.findMany({ where: { classId: cls.id }, orderBy: { id: 'asc' } });
    const ability = students.map(() => 0.4 + 0.55 * rand());

    // Everyone takes the compulsory subjects, and one elective each
    const takes = (studentIndex: number, subjectIndex: number) =>
      SUBJECTS[subjectIndex].type === SubjectType.COMPULSORY || subjectIndex === 5 + (studentIndex % 2);
    await tx.studentSubject.createMany({
      data: students.flatMap((student, si) =>
        subjectClasses
          .filter((_, subIndex) => takes(si, subIndex))
          .map((sc) => ({ studentId: student.id, subjectClassId: sc.id })),
      ),
    });

    const writeTest = async (
      name: string,
      type: TestType,
      when: { month: number; year: number; testDate?: Date },
      maxOf: (max: number) => number,
      filledStudents: number,
      absentCell?: { student: number; subject: number },
    ) => {
      const maxes = SUBJECTS.map((s) => maxOf(s.max));
      const test = await tx.test.create({
        data: {
          name,
          testType: type,
          month: when.month,
          year: when.year,
          testDate: when.testDate ?? null,
          totalMarks: maxes.reduce((a, b) => a + b, 0),
          classId: cls.id,
        },
      });
      const testSubjects: TestSubject[] = [];
      for (const [i, sc] of subjectClasses.entries()) {
        testSubjects.push(
          await tx.testSubject.create({ data: { testId: test.id, subjectClassId: sc.id, maxMarks: maxes[i] } }),
        );
      }
      if (filledStudents === 0) return;
      const scores: Prisma.StudentScoreCreateManyInput[] = [];
      students.slice(0, filledStudents).forEach((student, si) => {
        testSubjects.forEach((ts, subIndex) => {
          if (!takes(si, subIndex)) return;
          const isAbsent = absentCell?.student === si && absentCell.subject === subIndex;
          const share = Math.min(1, Math.max(0.15, ability[si] + (rand() - 0.5) * 0.24));
          const marks = isAbsent ? 0 : Math.round(maxes[subIndex] * share * 2) / 2;
          scores.push({ studentId: student.id, testSubjectId: ts.id, marksObtained: marks, absent: isAbsent });
        });
      });
      await tx.studentScore.createMany({ data: scores });
    };

    for (const m of monthly) {
      await writeTest(
        `${MONTHS[m.month - 1]} Test`,
        TestType.MONTHLY,
        m,
        (max) => max,
        m.filled ? students.length : spec.currentMonthFilled,
      );
    }

    if (spec.withSession) {
      for (const [i, date] of sessionDates.entries()) {
        await writeTest(
          `Test ${i + 1}`,
          TestType.SESSION,
          { month: date.getUTCMonth() + 1, year: date.getUTCFullYear(), testDate: utcDay(date) },
          (max) => Math.round(max * 0.6),
          students.length,
          // One student was absent for Maths in Test 4, to show the A on the card
          i === 3 ? { student: 2, subject: 2 } : undefined,
        );
      }
    }

    // Conduct for every month that has marks (the session tests' months and the filled monthly ones)
    const conductMonths = new Map<string, { month: number; year: number }>();
    for (const date of spec.withSession ? sessionDates : []) {
      conductMonths.set(`${date.getUTCFullYear()}-${date.getUTCMonth()}`, {
        month: date.getUTCMonth() + 1,
        year: date.getUTCFullYear(),
      });
    }
    for (const m of monthly.filter((x) => x.filled)) conductMonths.set(`${m.year}-${m.month - 1}`, m);
    const conduct: Prisma.StudentConductCreateManyInput[] = [];
    for (const m of conductMonths.values()) {
      for (const student of students) {
        conduct.push({
          studentId: student.id,
          month: m.month,
          year: m.year,
          behaviour: RATINGS[Math.floor(rand() * RATINGS.length)],
          uniformCleanliness: RATINGS[Math.floor(rand() * RATINGS.length)],
        });
      }
    }
    await tx.studentConduct.createMany({ data: conduct });
  }
};

export const resetDemo = async (): Promise<void> => {
  if (!env.demoMode) {
    throw new Error('Refusing to reset: DEMO_MODE is not true. This is meant for the public demo only.');
  }
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error('Refusing to reset: ADMIN_EMAIL and ADMIN_PASSWORD (the demo login) are not set.');
  }

  await prisma.$transaction(
    async (tx) => {
      // Only ever wipe a database that is empty or already holds the sample school
      const schools = await tx.institute.findMany({ select: { name: true } });
      if (schools.some((school) => school.name !== DEMO_SCHOOL.name)) {
        throw new Error(
          `Refusing to reset: this database holds a school called "${schools.find((s) => s.name !== DEMO_SCHOOL.name)?.name}", not the demo. Nothing was changed.`,
        );
      }
      if (schools.length === 0 && (await tx.student.count()) > 0) {
        throw new Error('Refusing to reset: this database has students but no demo school. Nothing was changed.');
      }

      await wipe(tx);
      await writeAdmin(tx);
      await writeSchool(tx);
    },
    { timeout: 120_000, maxWait: 15_000 },
  );
};
