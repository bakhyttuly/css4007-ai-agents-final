// Descriptions of the tools for the LLM (Gemini "function declarations").
// The LLM reads the name, the description and the parameters, then decides
// which tool to call and with which arguments.

export const toolDeclarations = [
  {
    name: "get_course_info",
    description:
      "Get information about one university course by its id: title, credits, exam date and instructor. " +
      "Use it when the user asks about a specific course.",
    parameters: {
      type: "object",
      properties: {
        course_id: {
          type: "string",
          description: "Course id: 2-4 letters followed by 3 digits, for example AI101",
        },
      },
      required: ["course_id"],
    },
  },
  {
    name: "calculate_gpa",
    description:
      "Calculate the credit-weighted GPA on a 4.0 scale from a list of grades and credits. " +
      "Always use it for GPA questions, do not calculate GPA yourself.",
    parameters: {
      type: "object",
      properties: {
        grades: {
          type: "array",
          description: "One item for each course",
          items: {
            type: "object",
            properties: {
              grade: {
                type: "string",
                description: "Letter grade (A, A-, B+, B, B-, C+, C, C-, D+, D, F) or grade points from 0 to 4.0",
              },
              credits: { type: "number", description: "Credits of the course, more than 0" },
            },
            required: ["grade", "credits"],
          },
        },
      },
      required: ["grades"],
    },
  },
  {
    name: "find_courses",
    description:
      "List university courses with title, credits, exam date and instructor. " +
      "Without arguments it returns all courses. Use it when the user does not give a course id, " +
      "for example: which courses exist, which exams are in a month, which courses a teacher has, " +
      "or which course has the most credits.",
    parameters: {
      type: "object",
      properties: {
        exam_month: {
          type: "string",
          description: "Only courses with the exam in this month, as year-month, for example 2027-01",
        },
        instructor: {
          type: "string",
          description: "Only courses whose instructor name contains this text, for example Omarova",
        },
      },
    },
  },
];
