-- AlterTable
ALTER TABLE "TranscriptSegment" ADD COLUMN     "authorId" TEXT;

-- CreateIndex
CREATE INDEX "TranscriptSegment_authorId_idx" ON "TranscriptSegment"("authorId");

-- AddForeignKey
ALTER TABLE "TranscriptSegment" ADD CONSTRAINT "TranscriptSegment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
