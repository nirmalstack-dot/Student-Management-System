import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    ownerType: { type: String, enum: ['student', 'staff', 'assignment', 'general'], required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: 'certificate' },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    fileUrl: { type: String, required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const DocumentRecord = mongoose.model('Document', documentSchema);
