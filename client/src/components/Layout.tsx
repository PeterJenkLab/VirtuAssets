import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

interface LayoutProps {
  children: React.ReactNode;
  onSearch: (query: string) => void;
  onCategorySelect?: (category: string) => void;
  selectedCategory?: string;
}

export function Layout({ children, onSearch, onCategorySelect, selectedCategory }: LayoutProps) {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header onSearch={onSearch} />
      <div className="flex flex-1 min-h-0">
        <Sidebar 
          onCategorySelect={onCategorySelect}
          selectedCategory={selectedCategory}
        />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
