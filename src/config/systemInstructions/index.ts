import { Part } from "@google/generative-ai";
import { 
  createInterviewInstructions,
  createSolverRoundInstructions,
  // cppInterviewerInstructions,
  // technicalInterviewerInstructions,
  // behavioralInterviewerInstructions 
} from "./interviewer";

// Export instruction types
export type SystemInstruction = {
  parts: Part[];
};

// Export all available instructions
export {
  createInterviewInstructions,
  createSolverRoundInstructions,
  // cppInterviewerInstructions,
  // technicalInterviewerInstructions,
  // behavioralInterviewerInstructions
  // You can add more instruction sets here in the future
};

// Export default instruction
export default createInterviewInstructions;
