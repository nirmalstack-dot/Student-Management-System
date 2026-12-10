import { CampusEvent } from '../../models/CampusService.model.js';

const EVENT_DEFS = [
  { title: 'Annual Day', category: 'cultural', offsetDays: 28, deptCode: null, venue: 'Main Auditorium', status: 'upcoming' },
  { title: 'Tech Fest', category: 'academic', offsetDays: 14, deptCode: 'CSE', venue: 'Innovation Plaza', status: 'upcoming' },
  { title: 'National Hackathon', category: 'academic', offsetDays: 9, deptCode: 'AIDS', venue: 'Central Compute Arena', status: 'upcoming' },
  { title: 'Sports Day', category: 'sports', offsetDays: 21, deptCode: null, venue: 'University Athletics Stadium', status: 'upcoming' },
  { title: 'Teachers Day', category: 'cultural', offsetDays: -95, deptCode: null, venue: 'Senate Hall', status: 'completed' },
  { title: 'AI Workshop', category: 'workshop', offsetDays: 5, deptCode: 'AIDS', venue: 'AI Research Lab 01', status: 'upcoming' },
  { title: 'Placement Drive', category: 'placement', offsetDays: 11, deptCode: 'CSE', venue: 'Placement Cell Complex', status: 'upcoming' },
  { title: 'Parent Teachers Meeting', category: 'meeting', offsetDays: 7, deptCode: null, venue: 'Department Seminar Halls', status: 'upcoming' },
  { title: 'Department Symposium', category: 'academic', offsetDays: 16, deptCode: 'ECE', venue: 'ECE Auditorium', status: 'upcoming' },
  { title: 'Science Exhibition', category: 'academic', offsetDays: 19, deptCode: 'EEE', venue: 'Central Exhibition Hall', status: 'upcoming' },
  { title: 'Coding Competition', category: 'academic', offsetDays: 4, deptCode: 'IT', venue: 'IT Programming Lab', status: 'upcoming' },
  { title: 'Alumni Meet', category: 'meeting', offsetDays: -25, deptCode: null, venue: 'Heritage Lawn', status: 'completed' },
  { title: 'NSS Camp', category: 'cultural', offsetDays: -45, deptCode: 'CIVIL', venue: 'Rural Outreach Village', status: 'completed' },
  { title: 'Industrial Visit', category: 'academic', offsetDays: 18, deptCode: 'MECH', venue: 'Aerospace Precision Plant', status: 'upcoming' },
  { title: 'College Orientation', category: 'academic', offsetDays: -120, deptCode: null, venue: 'Main Auditorium', status: 'completed' },
  { title: 'Project Expo', category: 'academic', offsetDays: 24, deptCode: 'CSE', venue: 'Tech Atrium', status: 'upcoming' },
  { title: 'Entrepreneurship Seminar', category: 'workshop', offsetDays: 12, deptCode: 'MBA', venue: 'MBA Executive Hall', status: 'upcoming' },
  { title: 'Cultural Competition', category: 'cultural', offsetDays: 22, deptCode: null, venue: 'Open Air Amphitheatre', status: 'upcoming' },
  { title: 'Blood Donation Camp', category: 'cultural', offsetDays: -15, deptCode: null, venue: 'Campus Medical Center', status: 'completed' },
  { title: 'Graduation Day', category: 'academic', offsetDays: -75, deptCode: null, venue: 'Convocation Grounds', status: 'completed' },
];

export async function seedEvents(collegeId, deptByCode, adminUserId) {
  const events = [];

  for (let i = 0; i < EVENT_DEFS.length; i++) {
    const def = EVENT_DEFS[i];
    const dept = def.deptCode ? deptByCode.get(def.deptCode) : null;
    const eventDate = new Date(Date.now() + def.offsetDays * 24 * 60 * 60 * 1000);
    const endDate = new Date(eventDate.getTime() + 6 * 3600 * 1000);

    const ev = await CampusEvent.findOneAndUpdate(
      { collegeId, title: def.title },
      {
        $setOnInsert: {
          collegeId,
          departmentId: dept?._id || null,
          title: def.title,
          subtitle: def.deptCode ? `${def.deptCode} Department` : 'College-Wide Event',
          description: `${def.title} hosted at ${def.venue} for EduNexus Institute of Technology students and faculty.`,
          category: def.category,
          eventDate,
          endDate,
          startTime: '09:30 AM',
          endTime: '04:00 PM',
          venue: def.venue,
          organizer: def.deptCode ? `${def.deptCode} Association` : 'EduNexus Cultural & Academic Council',
          registrationLimit: 250,
          participantCount: 85 + ((i * 11) % 140),
          status: def.status,
          imageUrl: `https://placehold.co/600x320/635BFF/FFFFFF?text=${encodeURIComponent(def.title)}`,
          createdBy: adminUserId,
        },
      },
      { upsert: true, new: true }
    );
    events.push(ev);
  }

  return { events };
}
