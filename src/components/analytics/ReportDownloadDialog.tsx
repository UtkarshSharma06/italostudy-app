import { isDesk } from '@/desk/on';
import { ReportPick } from '@/desk/progress';
import { progressReport } from '@/utils/progressReport';
import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Download, Loader2, TrendingUp, Clock, Award } from "lucide-react";
import { toast } from "sonner";

interface ReportDownloadDialogProps {
    userData: {
        name: string;
        exam: string;
        stats: {
            accuracy: string;
            timeSpent: string;
            verifiedSkills: string;
            percentile: string;
            rank: number;
            points: number;
        };
        subjectData: any[];
        mockHistory: any[];
        topicMastery: any[];
        scoring?: { correct: number; incorrect: number };
    };
    syllabus?: any; // Added syllabus to show all topics
    trigger?: React.ReactNode;
}

export default function ReportDownloadDialog({ userData, syllabus, trigger }: ReportDownloadDialogProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [includeMocks, setIncludeMocks] = useState(true);
    const [selectedSubjects, setSelectedSubjects] = useState<string[]>(
        userData.subjectData.map(s => s.subject)
    );

    const toggleSubject = (subject: string) => {
        setSelectedSubjects(prev =>
            prev.includes(subject)
                ? prev.filter(s => s !== subject)
                : [...prev, subject]
        );
    };

    const generatePDF = async () => {
        setIsGenerating(true);
        try {
            await progressReport(userData, { subjects: selectedSubjects, mocks: includeMocks, syllabus });
            toast.success("Your report is ready.");
            setIsOpen(false);
        } catch (error) {
            console.error("Report PDF:", error);
            toast.error("The report didn’t work. Check your connection and try again.");
        } finally {
            setIsGenerating(false);
        }
    };

    if (isDesk()) return (
        <>
            <span onClick={() => setIsOpen(true)}>{trigger}</span>
            <ReportPick open={isOpen} onClose={() => setIsOpen(false)} subjects={userData.subjectData.map(s => s.subject)} picked={selectedSubjects} toggle={toggleSubject} mocks={includeMocks} setMocks={setIncludeMocks} busy={isGenerating} make={generatePDF} />
        </>
    );

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button variant="outline" className="gap-2 rounded-2xl border-indigo-100 hover:bg-indigo-50">
                        <TrendingUp className="w-4 h-4" />
                        Download Report
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] rounded-[2.5rem] p-8">
                <DialogHeader>
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center mb-4">
                        <Award className="w-6 h-6 text-indigo-600" />
                    </div>
                    <DialogTitle className="text-2xl font-black tracking-tight">Download Report</DialogTitle>
                    <DialogDescription className="text-slate-500 font-medium">
                        Choose what goes in it.
                    </DialogDescription>
                </DialogHeader>

                <div className="py-6 space-y-6">
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Subjects</Label>
                        <div className="grid grid-cols-2 gap-3">
                            {userData.subjectData.map((s) => (
                                <div 
                                    key={s.subject} 
                                    className={`flex items-center space-x-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                                        selectedSubjects.includes(s.subject) 
                                        ? 'bg-indigo-50 border-indigo-200 ring-1 ring-indigo-200' 
                                        : 'bg-white border-slate-100 hover:border-slate-200'
                                    }`}
                                    onClick={() => toggleSubject(s.subject)}
                                >
                                    <Checkbox 
                                        id={s.subject} 
                                        checked={selectedSubjects.includes(s.subject)}
                                        onCheckedChange={() => toggleSubject(s.subject)}
                                        className="rounded-lg data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                                    />
                                    <label
                                        htmlFor={s.subject}
                                        className="text-xs font-bold text-slate-700 leading-none flex-1 cursor-pointer"
                                    >
                                        {s.subject}
                                    </label>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center space-x-3 p-4 bg-slate-50 rounded-[1.5rem] border border-slate-100">
                        <Clock className="w-5 h-5 text-indigo-500" />
                        <div className="grid gap-1.5 leading-none cursor-pointer" onClick={() => setIncludeMocks(!includeMocks)}>
                            <label htmlFor="mocks" className="text-sm font-black text-slate-700 cursor-pointer">
                                Mock tests
                            </label>
                            <p className="text-[11px] text-slate-400 font-medium">
                                Your marks in every mock, and how they move.
                            </p>
                        </div>
                        <Checkbox 
                            id="mocks" 
                            checked={includeMocks} 
                            onCheckedChange={(checked) => setIncludeMocks(checked as boolean)}
                            className="ml-auto w-5 h-5 rounded-lg data-[state=checked]:bg-indigo-600 data-[state=checked]:border-indigo-600"
                        />
                    </div>
                </div>

                <DialogFooter className="sm:justify-center">
                    <Button 
                        onClick={generatePDF} 
                        disabled={isGenerating || selectedSubjects.length === 0}
                        className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-700 px-8 font-black uppercase tracking-widest h-14 relative overflow-hidden group shadow-xl shadow-indigo-500/20"
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                Generating Report...
                            </>
                        ) : (
                            <>
                                <Download className="mr-2 h-5 w-5" />
                                DOWNLOAD REPORT
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
