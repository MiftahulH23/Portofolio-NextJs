import { BoxGeometry, Color, Matrix4, MeshBasicMaterial } from "three";
import { expect, test } from "vitest";
import { PieceMesh } from "./PieceMesh";

test("it can be drawn again after it was put away, as React's development mode does with every component", () => {
  const box = new BoxGeometry(), mesh = new PieceMesh(1, box.getAttribute("position").count, box.index!.count, new MeshBasicMaterial()), id = mesh.addInstance(mesh.addGeometry(box));
  mesh.setColorAt(id, new Color(1, 0, 0));
  mesh.dispose();
  mesh.dispose();
  const at = new Matrix4().makeTranslation(3, 0, 0);
  mesh.setMatrixAt(id, at);
  mesh.setVisibleAt(id, true);
  expect(mesh.getMatrixAt(id, new Matrix4()).elements).toEqual(at.elements);
  const color = new Color();
  mesh.getColorAt(id, color);
  expect(color.getHex()).toBe(0xff0000);
});
