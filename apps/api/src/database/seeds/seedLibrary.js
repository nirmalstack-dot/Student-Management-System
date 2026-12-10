import QRCode from 'qrcode';
import {
  DigitalResource,
  LibraryBook,
  LibraryIssue,
  LibraryReservation,
} from '../../models/CampusService.model.js';

const BOOK_CATEGORIES = [
  'Computer Science',
  'Artificial Intelligence',
  'Information Security',
  'Electronics & VLSI',
  'Power Systems',
  'Mechanical Design',
  'Structural Engineering',
  'Management & Finance',
];

const PUBLISHERS = [
  'MIT Press Academic',
  'Pearson Higher Ed',
  'McGraw-Hill Education',
  'Springer Technical',
  'O\'Reilly Media',
];

const AUTHORS = [
  'Thomas H. Cormen',
  'Abraham Silberschatz',
  'Ian Goodfellow',
  'Andrew S. Tanenbaum',
  'Robert C. Martin',
  'Behrouz A. Forouzan',
  'Simon Haykin',
  'Muhammad H. Rashid',
  'Yunus A. Cengel',
  'Philip Kotler',
];

export async function seedLibrary(collegeId, allStudents, hodUserByDeptCode) {
  const existingCount = await LibraryBook.countDocuments({ collegeId });
  let books = [];

  if (existingCount >= 100) {
    books = await LibraryBook.find({ collegeId }).lean();
  } else {
    const sampleQr = await QRCode.toDataURL('EDUNEXUS-LIBRARY-BOOK');
    const docs = [];
    for (let i = 1; i <= 105; i++) {
      const cat = BOOK_CATEGORIES[(i - 1) % BOOK_CATEGORIES.length];
      const author = AUTHORS[(i - 1) % AUTHORS.length];
      const publisher = PUBLISHERS[(i - 1) % PUBLISHERS.length];
      const totalCopies = 4 + (i % 7);
      const issued = i <= 12 ? 1 : 0;

      docs.push({
        collegeId,
        isbn: `978-0-${String(100000 + i * 73).slice(0, 6)}-${i % 10}`,
        title: `${cat} Reference Vol. ${i}`,
        author,
        publisher,
        category: cat,
        totalCopies,
        availableCopies: totalCopies - issued,
        shelfLocation: `${cat.slice(0, 2).toUpperCase()}-R${Math.ceil(i / 10)}-S${(i % 10) + 1}`,
        qrCodeDataUrl: sampleQr,
      });
    }
    books = await LibraryBook.insertMany(docs);
  }

  // Seed Issues (including returned, active, and overdue with fine) & Reservations
  const existingIssues = await LibraryIssue.countDocuments({ collegeId });
  if (existingIssues === 0 && books.length >= 15 && allStudents.length >= 10) {
    for (let i = 0; i < 12; i++) {
      const book = books[i];
      const student = allStudents[i * 5];
      const isOverdue = i < 3;
      const isReturned = i >= 8;

      await LibraryIssue.create({
        collegeId,
        bookId: book._id,
        borrowerId: student.userId,
        borrowerName: student.name,
        issuedAt: new Date(Date.now() - (isOverdue ? 22 : 6) * 24 * 60 * 60 * 1000),
        dueDate: new Date(Date.now() + (isOverdue ? -5 : 8) * 24 * 60 * 60 * 1000),
        returnedAt: isReturned ? new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) : null,
        fineAmount: isOverdue ? 50 : 0,
        status: isReturned ? 'returned' : isOverdue ? 'overdue' : 'issued',
      });
    }

    for (let r = 0; r < 5; r++) {
      const stu = allStudents[r + 2];
      await LibraryReservation.create({
        collegeId,
        bookId: books[r]._id,
        userId: stu.userId,
        userName: stu.name,
        status: 'active',
      });
    }
  }

  // Digital library resources
  const digitalCount = await DigitalResource.countDocuments({ collegeId });
  if (digitalCount === 0) {
    const hod = Array.from(hodUserByDeptCode.values())[0];
    await DigitalResource.insertMany([
      {
        collegeId,
        title: 'Algorithms & Complexity Lecture Compendium',
        author: hod?.name || 'CSE Faculty',
        category: 'Computer Science',
        resourceUrl: 'https://ocw.mit.edu',
        format: 'PDF',
      },
      {
        collegeId,
        title: 'Modern Neural Architectures Video Series',
        author: 'AI & DS Research Cell',
        category: 'Artificial Intelligence',
        resourceUrl: 'https://arxiv.org',
        format: 'Video',
      },
      {
        collegeId,
        title: 'Corporate Valuation & FinTech Casebook',
        author: 'MBA Department Press',
        category: 'Management',
        resourceUrl: 'https://papers.ssrn.com',
        format: 'EPUB',
      },
    ]);
  }

  return { booksCount: books.length };
}
