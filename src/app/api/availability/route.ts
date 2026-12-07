import { NextResponse } from "next/server";
import { availabilityQuerySchema } from "@/lib/validation/booking";
import { getDayAvailability } from "@/lib/booking/service";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? "";
    const rawServices = searchParams.get("serviceIds") ?? "";
    const serviceIds = rawServices
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rawBarber = searchParams.get("barberId");
    const barberId = rawBarber && rawBarber !== "any" ? rawBarber : null;

    const parsed = availabilityQuerySchema.safeParse({
      date,
      serviceIds,
      barberId,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid availability parameters", issues: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const result = await getDayAvailability({
      dateStr: parsed.data.date,
      serviceIds: parsed.data.serviceIds,
      barberId: parsed.data.barberId ?? null,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load availability.",
      },
      { status: 400 }
    );
  }
}
