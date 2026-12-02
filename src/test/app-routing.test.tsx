import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";
import { LanguageProvider } from "@/lib/i18n";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/",
}));

describe("App root page", () => {
  it("renders the KasaDoc consultation workspace", () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <LanguageProvider>
          <HomePage />
        </LanguageProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText("Patient vitals")).toBeInTheDocument();
    expect(screen.getAllByText("Ama Mensah").length).toBeGreaterThan(0);
  });
});
