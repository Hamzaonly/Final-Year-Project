
import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Privacy() {
  return (
    <div className="max-w-3xl mx-auto py-8">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex items-center gap-4 mb-8">
          <Link to="/">
            <Button variant="outline" size="icon" className="border-white/10 bg-[#151b24] text-white/70 hover:bg-white/5 hover:text-white shadow-sm rounded-xl" aria-label="Back to home">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-teal-400" />
            <h1 className="text-3xl font-bold tracking-tight text-white">Privacy Policy</h1>
          </div>
        </div>

        <Card className="p-8 bg-[#151b24] border-white/10 shadow-sm shadow-black/40 rounded-2xl prose prose-invert max-w-none">
          <p className="text-sm text-white/40 mb-6">Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>

          <h2 className="text-lg font-bold text-white mt-6 mb-3">1. Information We Collect</h2>
          <p className="text-white/60 text-sm leading-relaxed mb-4">
            Aura collects the following information during your use of the platform: your name and email address (for account creation), 
            video and audio data from your camera and microphone (processed locally in your browser for real-time analysis), 
            interview session data including scores, transcripts, and AI feedback, and usage analytics to improve our services.
          </p>

          <h2 className="text-lg font-bold text-white mt-6 mb-3">2. How We Use Your Data</h2>
          <p className="text-white/60 text-sm leading-relaxed mb-4">
            Your data is used solely for providing and improving the Aura interview coaching experience. 
            Video and audio streams are processed in real-time within your browser and are not stored on our servers. 
            Interview results are stored in your personal account for your review and progress tracking.
          </p>

          <h2 className="text-lg font-bold text-white mt-6 mb-3">3. Data Storage</h2>
          <p className="text-white/60 text-sm leading-relaxed mb-4">
            Account information and interview results are stored securely using Google Firebase services. 
            Some session data may also be stored locally in your browser's storage for offline access.
          </p>

          <h2 className="text-lg font-bold text-white mt-6 mb-3">4. Third-Party Services</h2>
          <p className="text-white/60 text-sm leading-relaxed mb-4">
            Aura uses Google Gemini AI for question generation and answer evaluation. 
            Your interview answers may be sent to Google's API for processing. 
            We also use Google Firebase for authentication and data storage.
          </p>

          <h2 className="text-lg font-bold text-white mt-6 mb-3">5. Your Rights</h2>
          <p className="text-white/60 text-sm leading-relaxed mb-4">
            You can delete your interview history at any time from the Dashboard. 
            You may request full account deletion by contacting our support team.
          </p>

          <h2 className="text-lg font-bold text-white mt-6 mb-3">6. Contact</h2>
          <p className="text-white/60 text-sm leading-relaxed">
            For privacy-related questions, please contact us through the platform.
          </p>
        </Card>
      </motion.div>
    </div>
  );
}
