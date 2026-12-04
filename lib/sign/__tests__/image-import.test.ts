import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CLASSES } from "../vocabulary";
import { extractParentFolderName, groupImageFilesByClass, mapFolderToLabel } from "../image-import";

describe("image-import helpers", () => {
  it("maps ASL folder names case-insensitively and handles separators", () => {
    assert.equal(mapFolderToLabel("A", CLASSES), "A");
    assert.equal(mapFolderToLabel("z", CLASSES), "Z");
    assert.equal(mapFolderToLabel("space", CLASSES), "SPACE");
    assert.equal(mapFolderToLabel("nothing", CLASSES), "NOTHING");
    assert.equal(mapFolderToLabel("thank you", CLASSES), "THANK_YOU");
    assert.equal(mapFolderToLabel("thank-you", CLASSES), "THANK_YOU");
    assert.equal(mapFolderToLabel("del", CLASSES), null);
  });

  it("extracts immediate parent folder across POSIX and Windows paths", () => {
    assert.equal(extractParentFolderName("asl_alphabet_train/B/B12.jpg"), "B");
    assert.equal(extractParentFolderName("asl\\space\\s1.png"), "space");
    assert.equal(extractParentFolderName("B12.jpg"), null);
  });

  it("groups valid images by class and reports unrecognized folders", () => {
    const files = [
      { name: "a1.jpg", type: "image/jpeg", webkitRelativePath: "asl/a/a1.jpg" },
      { name: "a2.png", type: "image/png", webkitRelativePath: "asl/A/a2.png" },
      { name: "s1.jpg", type: "image/jpeg", webkitRelativePath: "asl/space/s1.jpg" },
      { name: "d1.jpg", type: "image/jpeg", webkitRelativePath: "asl/del/d1.jpg" },
      { name: "notes.txt", type: "text/plain", webkitRelativePath: "asl/a/notes.txt" },
    ];
    const { byClass, ignoredFolders, totalImages } = groupImageFilesByClass(files, CLASSES);
    assert.equal(totalImages, 4);
    assert.equal(byClass.get("A")?.length, 2);
    assert.equal(byClass.get("SPACE")?.length, 1);
    assert.deepEqual(ignoredFolders, ["del"]);
  });
});
