import { PackageTicket } from './package-ticket';

/** The kind of package every listing must state. */
export function ExamplePackage() {
  return (
    <PackageTicket
      label="Example package"
      title="Birthday party, 3 hours"
      priceCents={2_800_000}
      depositCents={700_000}
      attributes={{
        hours: 3,
        shooters: 1,
        editedImages: 150,
        rawDelivery: true,
        albumIncluded: false,
        droneIncluded: false,
        videoIncluded: false,
        travelRadiusKm: 25,
        turnaroundDays: 7,
      }}
    />
  );
}
