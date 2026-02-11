import path from 'path';
import fs from 'fs-extra';
import { glob } from 'glob';
import { GeminiClient } from './gemini';

export async function analyzeStructure(projectPath: string, geminiClient: GeminiClient): Promise<{ score: number, suggestions: string[] }> {
    const files = await glob('**/*', { cwd: projectPath, ignore: ['node_modules/**', '.next/**', 'dist/**', '.git/**'], nodir: true });
    
    // Create a tree representation or list of files
    const fileList = files.slice(0, 200).join('\n'); // Limit to 200 files for context window if needed, or structured tree

    const prompt = `
    Analyze the following project file structure and folder organization.
    Determine if it follows standard best practices for a Node.js/TypeScript/React project.
    
    Files:
    ${fileList}

    Provide a JSON response with:
    - score: A number between 0 and 100 representing the quality of the folder structure.
    - suggestions: An array of strings with specific improvements.
    
    Format:
    \`\`\`json
    {
        "score": 85,
        "suggestions": ["suggestion 1", "suggestion 2"]
    }
    \`\`\`
    `;

    try {
        const responseText = await geminiClient.generateContent(prompt);
        // Extract JSON from markdown code block if present
        const jsonMatch = responseText.match(/```json\n([\s\S]*?)\n```/) || responseText.match(/{[\s\S]*}/);
        const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : responseText;
        
        const result = JSON.parse(jsonStr);
        return {
            score: result.score || 0,
            suggestions: result.suggestions || []
        };
    } catch (error) {
        console.error("Error analyzing structure:", error);
        return { score: 0, suggestions: ["Failed to analyze structure."] };
    }
}
