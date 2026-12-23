import { expect, test } from "vitest";
import { AREAS } from "@/world/workshop/net";
import { createRideRef, ring, teleport } from "./ride-ref";

test("the bell wakes the machine nearby, and only that one", () => {
  const ride = createRideRef();
  teleport(ride, AREAS[1].x + 10, AREAS[1].z, 0);
  ring(ride);
  expect(ride.show).toMatchObject({ skills: 1, experience: 0, projects: 0, education: 0, contact: 0 });
});

test("far from every machine the bell only rings", () => {
  const ride = createRideRef(), before = ride.show;
  teleport(ride, 0, -30, 0);
  ring(ride);
  expect(ride.show).toEqual(before);
});
