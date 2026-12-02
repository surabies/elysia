import { describe, it, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

describe("Mapbox GL Configuration", () => {
  it("apps/web menggunakan mapbox-gl dan memiliki helper src/lib/mapbox.ts", () => {
    const pkgPath = join(process.cwd(), "apps", "web", "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
    };

    expect(pkg.dependencies?.["mapbox-gl"]).toBeDefined();
    expect(pkg.dependencies?.["maplibre-gl"]).toBeUndefined();

    const helperPath = join(process.cwd(), "apps", "web", "src", "lib", "mapbox.ts");
    expect(existsSync(helperPath)).toBe(true);
  });
});
