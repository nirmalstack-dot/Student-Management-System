import { DAYS_OF_WEEK } from '@edunexus/constants';
import {
  HostelOutpass,
  HostelRoom,
  HostelVisitor,
  MessMenu,
  TransportRoute,
} from '../../models/CampusService.model.js';

export async function seedHostelAndTransport(collegeId, allStudents, adminUserId) {
  // 1. HOSTELS (2 Hostels: Aryabhata Boys Hostel & Kalpana Chawla Girls Hostel)
  let roomsCount = await HostelRoom.countDocuments({ collegeId });
  if (roomsCount === 0) {
    const maleStudents = allStudents.filter((s) => s.gender === 'male');
    const femaleStudents = allStudents.filter((s) => s.gender === 'female');

    const hostelDefs = [
      { hostelName: 'Aryabhata Boys Hostel', pool: maleStudents, prefix: 'AB' },
      { hostelName: 'Kalpana Chawla Girls Hostel', pool: femaleStudents, prefix: 'KC' },
    ];

    for (const h of hostelDefs) {
      let poolCursor = 0;
      for (let r = 1; r <= 6; r++) {
        const roomNumber = `${h.prefix}-10${r}`;
        const capacity = 2;
        const occupants = [];
        const beds = [];
        for (let b = 1; b <= capacity; b++) {
          const student = r <= 4 && poolCursor < h.pool.length ? h.pool[poolCursor++] : null;
          if (student) occupants.push(student._id);
          beds.push({
            bedCode: `${roomNumber}-B${b}`,
            occupantId: student?._id || null,
            status: student ? 'occupied' : 'available',
          });
        }
        await HostelRoom.create({
          collegeId,
          hostelName: h.hostelName,
          roomNumber,
          roomType: 'double',
          capacity,
          occupantIds: occupants,
          beds,
          monthlyFee: 6800,
          status: occupants.length >= capacity ? 'full' : 'available',
        });
        roomsCount++;
      }
    }

    // Mess menu for Monday-Saturday
    for (const day of DAYS_OF_WEEK) {
      await MessMenu.findOneAndUpdate(
        { collegeId, dayOfWeek: day },
        {
          $setOnInsert: {
            collegeId,
            dayOfWeek: day,
            breakfast: day === 'Saturday' ? 'Masala Dosa, Chutney, Coffee' : 'Idli Vada, Pongal, Tea/Coffee',
            lunch: 'Steamed Rice, Dal Tadka, Seasonal Sabzi, Curd & Chapati',
            dinner: 'Phulka, Paneer Curry / Veg Pulao, Salad & Sweet',
            monthlyMessFee: 3600,
          },
        },
        { upsert: true }
      );
    }

    // Outpasses & Visitors
    for (let i = 0; i < 6 && i < allStudents.length; i++) {
      await HostelOutpass.create({
        collegeId,
        studentId: allStudents[i]._id,
        reason: i % 2 === 0 ? 'Weekend family visit' : 'Attending technical workshop',
        destination: i % 2 === 0 ? 'Mysuru' : 'Bengaluru Central',
        outDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        returnDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
        status: i < 2 ? 'pending' : 'approved',
        approvedBy: i < 2 ? null : adminUserId,
      });

      await HostelVisitor.create({
        collegeId,
        hostelName: i % 2 === 0 ? 'Aryabhata Boys Hostel' : 'Kalpana Chawla Girls Hostel',
        visitorName: allStudents[i].guardian?.name || 'Parent Visitor',
        phone: allStudents[i].guardian?.phone || '+91 9800001111',
        studentId: allStudents[i]._id,
        purpose: 'Family visit and document handoff',
      });
    }
  }

  // 2. TRANSPORT (5 Buses)
  let busCount = await TransportRoute.countDocuments({ collegeId });
  if (busCount === 0) {
    const busDefs = [
      {
        code: 'BUS-01',
        name: 'Indiranagar — Electronic City Express',
        vehicle: 'KA-01-ED-4401',
        driver: 'Ramesh Kumar',
        phone: '+91 9844010001',
        stops: ['Indiranagar', 'Domlur', 'Koramangala', 'Silk Board', 'EduNexus Campus'],
        lat: 12.9352,
        lng: 77.6245,
        fee: 2600,
      },
      {
        code: 'BUS-02',
        name: 'Whitefield — Marathahalli Tech Shuttle',
        vehicle: 'KA-01-ED-4402',
        driver: 'Suresh Gowda',
        phone: '+91 9844010002',
        stops: ['ITPL Gate', 'Marathahalli', 'Bellandur', 'HSR Layout', 'EduNexus Campus'],
        lat: 12.9592,
        lng: 77.6974,
        fee: 2800,
      },
      {
        code: 'BUS-03',
        name: 'Jayanagar — Bannerghatta Corridor',
        vehicle: 'KA-01-ED-4403',
        driver: 'Manjunath N',
        phone: '+91 9844010003',
        stops: ['Jayanagar 4th Block', 'JP Nagar', 'Meenakshi Mall', 'EduNexus Campus'],
        lat: 12.925,
        lng: 77.5938,
        fee: 2400,
      },
      {
        code: 'BUS-04',
        name: 'Yelahanka — Hebbal North Express',
        vehicle: 'KA-01-ED-4404',
        driver: 'Prakash Rao',
        phone: '+91 9844010004',
        stops: ['Yelahanka', 'Hebbal', 'Mekhri Circle', 'Majestic', 'EduNexus Campus'],
        lat: 13.0358,
        lng: 77.597,
        fee: 3200,
      },
      {
        code: 'BUS-05',
        name: 'Malleshwaram — Rajajinagar Loop',
        vehicle: 'KA-01-ED-4405',
        driver: 'Venkatesh B',
        phone: '+91 9844010005',
        stops: ['Malleshwaram', 'Rajajinagar', 'Vijayanagar', 'Banashankari', 'EduNexus Campus'],
        lat: 12.9982,
        lng: 77.553,
        fee: 2900,
      },
    ];

    for (let i = 0; i < busDefs.length; i++) {
      const b = busDefs[i];
      const assigned = allStudents.slice(i * 6, i * 6 + 6).map((s) => s._id);
      await TransportRoute.create({
        collegeId,
        routeCode: b.code,
        routeName: b.name,
        vehicleNumber: b.vehicle,
        driverName: b.driver,
        driverPhone: b.phone,
        stops: b.stops,
        capacity: 45,
        assignedStudentIds: assigned,
        monthlyFee: b.fee,
        gpsTelemetry: {
          latitude: b.lat,
          longitude: b.lng,
          speedKmph: 34 + i * 2,
          currentStop: b.stops[1],
          status: 'active',
          lastPingAt: new Date(),
        },
        maintenanceLogs: [
          {
            date: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
            description: 'Quarterly brake, engine oil & GPS tracker calibration',
            cost: 4800,
            nextServiceDate: new Date(Date.now() + 65 * 24 * 60 * 60 * 1000),
          },
        ],
      });
      busCount++;
    }
  }

  return { roomsCount, busCount };
}
