import { useEffect, useState } from "react";

const helpQuestions = [
  {
    id: "save-plan",
    question: "How do I save a budget?",
    answer: "Choose Save current plan, give it a name, and save. Signed-out plans stay on this device; sign in to sync them with your profile.",
  },
  {
    id: "sync-plans",
    question: "How can I use my plans on another device?",
    answer: "Choose Create account / Sign in in the top corner. Your account can sync event plans and saved trip or monthly plans across devices.",
  },
  {
    id: "password",
    question: "How do I reset or change my password?",
    answer: "On the sign-in page, choose Forgot password. If you are signed in, open Profile and choose Change password.",
  },
  {
    id: "planner-types",
    question: "Can I plan a trip or monthly budget?",
    answer: "Yes. Return to All planners and choose Plan a trip or Plan a monthly budget.",
  },
  {
    id: "expense-tracking",
    question: "Does this track expenses or connect to my bank?",
    answer: "No. This planner helps estimate and allocate budgets; it does not track transactions or connect to bank accounts.",
  },
];

function HelpChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedQuestion, setSelectedQuestion] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  const selectedAnswer = helpQuestions.find((item) => item.id === selectedQuestion);

  return (
    <aside className="help-chat-widget">
      <section
        id="planner-help-panel"
        className="help-chat-panel"
        aria-labelledby="planner-help-title"
        hidden={!isOpen}
      >
        <header className="help-chat-header">
          <div>
            <h2 id="planner-help-title">Planner help</h2>
            <p>Choose a question to see a quick answer.</p>
          </div>
          <button className="help-chat-close" type="button" aria-label="Close help" onClick={() => setIsOpen(false)}>
            ×
          </button>
        </header>
        <div className="help-chat-body">
          <div className="help-chat-questions">
            {helpQuestions.map((item) => (
              <button
                className="help-chat-question"
                type="button"
                key={item.id}
                aria-pressed={selectedQuestion === item.id}
                onClick={() => setSelectedQuestion(item.id)}
              >
                {item.question}
              </button>
            ))}
          </div>
          {selectedAnswer && (
            <p className="help-chat-answer" role="status">
              {selectedAnswer.answer}
            </p>
          )}
        </div>
      </section>
      <button
        className="help-chat-launcher"
        type="button"
        aria-label={isOpen ? "Close help" : "Open planner help"}
        aria-expanded={isOpen}
        aria-controls="planner-help-panel"
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className="help-chat-icon" aria-hidden="true">{isOpen ? "×" : "?"}</span>
        <span>{isOpen ? "Close" : "Help"}</span>
      </button>
    </aside>
  );
}

export default HelpChatbot;
