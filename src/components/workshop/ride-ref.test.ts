import { expect, test } from "vitest";
import { AREAS } from "@/world/workshop/net";
import { createRideRef, ring, teleport } from "./ride-ref";

test("the bell wakes the machine nearby, and only that one", () => {
  const ride = createRideRef();
  teleport(ride, AREAS[2].x + 10, AREAS[2].z, 0);
  ring(ride);
  expect(ride.show).toMatchObject({ skills: 0, experience: 1, projects: 0, education: 0, contact: 0 });
});

test("far from every machine the bell only rings", () => {
  const ride = createRideRef(), before = ride.show;
  teleport(ride, 0, -30, 0);
  ring(ride);
  expect(ride.show).toEqual(before);
});
