import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search, Trash2, Calendar, Award } from 'lucide-react';
import { useAuth } from '@/src/lib/auth';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useInterviews } from '@/src/hooks/useInterviews';

export default function InterviewHistory() {
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { user } = useAuth();
  const { interviews, loading, removeInterview } = useInterviews(user?.uid);

  const handleDelete = async (interviewId: string) => {
    try {
      await removeInterview(interviewId);
    } catch (err) {
      console.error('Could not delete interview:', err);
      return;
    }

  };

  // Filter by search
  const filtered = interviews.filter(i => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (i.role || '').toLowerCase().includes(q) ||
      (i.industry || '').toLowerCase().includes(q) ||
      (i.difficulty || '').toLowerCase().includes(q) ||
      (i.persona || '').toLowerCase().includes(q)
    );
  });

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
      case 'hard': return 'bg-red-500/10 text-red-400 border-red-500/20';
      default: return 'bg-amber-500/10 text-amber-300 border-amber-500/20';
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      {/* Header */}
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Link to="/dashboard">
            <Button variant="outline" size="icon" className="border-white/15 bg-transparent text-white/70 hover:bg-white/10 shadow-sm shadow-black/40 rounded-xl" aria-label="Back to dashboard">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">Interview History</h1>
            <p className="text-white/50 text-sm">{interviews.length} total sessions</p>
          </div>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <Input
            placeholder="Search by role, industry..."
            className="bg-[#151b24] border-white/10 pl-10 h-10 text-sm text-white placeholder:text-white/40 focus:border-teal-400"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            aria-label="Search interviews"
          />
        </div>
      </header>

      {/* List */}
      <Card className="bg-[#151b24] border-white/10 shadow-sm shadow-black/40 overflow-hidden">
        {loading ? (
          <div className="space-y-0">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="p-6 flex items-center justify-between border-b border-white/10 animate-pulse">
                <div className="flex flex-col gap-2 flex-1">
                  <div className="h-4 bg-white/10 rounded w-48" />
                  <div className="h-3 bg-white/5 rounded w-32" />
                </div>
                <div className="h-4 bg-white/10 rounded w-16" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-white/50">
            {searchQuery ? 'No interviews match your search.' : 'No interviews yet. Start your first practice session!'}
          </div>
        ) : (
          paginated.map((interview, idx) => (
            <div
              key={interview.id}
              className={`flex flex-col gap-3 p-4 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5 ${
                idx !== paginated.length - 1 ? 'border-b border-white/10' : ''
              }`}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold text-white">{interview.role || 'Untitled'}</span>
                  {interview.difficulty && (
                    <Badge variant="outline" className={`px-1.5 py-0 text-[9px] font-bold uppercase ${getDifficultyColor(interview.difficulty)}`}>
                      {interview.difficulty}
                    </Badge>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-white/40">
                  {interview.date && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {interview.date}
                    </span>
                  )}
                  {interview.persona && <span>· {interview.persona}</span>}
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end sm:gap-4">
                <div className="flex flex-col items-start gap-1 sm:items-end">
                  <div className="flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-teal-400" />
                    <span className="text-sm font-bold text-white">{interview.score}%</span>
                  </div>
                  <Progress value={interview.score} className="h-1 w-24 bg-white/10 sm:w-20" />
                </div>

                <div className="flex items-center gap-1">
                  <Link to={`/results/${interview.id}`}>
                    <Button variant="ghost" size="icon" className="text-white/40 hover:bg-white/10 hover:text-white" aria-label="View results">
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>

                  <AlertDialog>
                    <AlertDialogTrigger render={
                      <Button variant="ghost" size="icon" className="text-white/30 hover:bg-red-500/10 hover:text-red-400" aria-label="Delete interview">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    } />
                    <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-[#151b24] text-white sm:max-w-sm">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-lg font-bold text-white">Delete Interview</AlertDialogTitle>
                        <AlertDialogDescription className="text-sm text-white/50">
                          Are you sure you want to delete this interview result? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="mt-4 gap-3 sm:gap-3">
                        <AlertDialogCancel className="cursor-pointer border-white/15 bg-transparent text-white/70 hover:bg-white/10">
                          Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleDelete(interview.id)}
                          className="cursor-pointer border-0 bg-red-600 text-white hover:bg-red-700"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </div>
          ))
        )}
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="border-white/15 text-white/70 bg-transparent hover:bg-white/10"
            aria-label="Previous page"
          >
            Previous
          </Button>
          <span className="text-sm text-white/50 px-3">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="border-white/15 text-white/70 bg-transparent hover:bg-white/10"
            aria-label="Next page"
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
