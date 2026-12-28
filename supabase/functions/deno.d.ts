/** Lo que las Edge Functions usan de Deno, para revisar sus tipos con `tsc` sin instalarlo. */
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): unknown;
};
