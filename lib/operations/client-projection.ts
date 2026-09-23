export type ClientJobSource = { id: string; job_number: string; customer_reference: string | null;
  service_type: string; direction: string; status: string; created_at: string };

export function projectClientJob(job: ClientJobSource) {
  return { id: job.id, reference: job.job_number, customerReference: job.customer_reference,
    service: job.service_type, direction: job.direction, status: job.status, createdAt: job.created_at };
}
