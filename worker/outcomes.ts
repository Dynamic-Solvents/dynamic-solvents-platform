type Tick = { state: "ran" | "disabled" | "handoff_not_ready"; failed: number };

function record(route: string, status: number, outcome: string) {
  console.info(JSON.stringify({ route, status, outcome, id: crypto.randomUUID() }));
}

// Never use a caller-provided path, identifier, query or exception in a record.
function routeName(path: string) {
  switch (path.replace(/\/$/, "")) {
    case "/api/enquiries": return "enquiries";
    case "/api/careers/vacancies": return "career_vacancies";
    case "/api/careers/applications": return "career_applications";
    case "/api/driver/session": return "driver_session";
    case "/api/driver/reports": return "driver_reports";
    case "/api/driver/task": return "driver_task";
    case "/api/auth/logout": return "logout";
    default: return "other_api";
  }
}

export async function observeApi(path: string, handle: () => Promise<Response>) {
  let response: Response;
  try {
    response = await handle();
  } catch {
    response = new Response("Internal server error", { status: 500, headers: { "cache-control": "no-store" } });
  }
  if (response.status >= 400) record(routeName(path), response.status, "error");
  return response;
}

export async function observeTick(run: () => Promise<Tick>) {
  let result: Tick;
  try {
    result = await run();
  } catch {
    record("enquiry_scheduler", 500, "failed");
    throw new Error("Enquiry scheduler failed");
  }
  if (result.failed) {
    record("enquiry_scheduler", 500, "queue_errors");
    throw new Error("Enquiry tick completed with recorded queue errors");
  }
  record("enquiry_scheduler", result.state === "ran" ? 200 : 204, result.state);
}
