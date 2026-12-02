export interface IMarksGridCell {
  studentExternalId: string;
  subjectExternalId: string;
  marksObtained: number | null;
  // Missed the subject: saved as 0 and printed as "A". marksObtained must be 0.
  absent?: boolean;
}

export interface ISaveMarksGrid {
  classExternalId: string;
  testExternalId: string;
  marks: IMarksGridCell[];
}

export interface IGetMarksGridQuery {
  classExternalId: string;
  testExternalId: string;
}
