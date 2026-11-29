import { calculateBreaks } from "./breakCalculator.js";

console.log("Short session:", calculateBreaks(15, 1));
console.log("Medium session:", calculateBreaks(60, 3));
console.log("Long session:", calculateBreaks(120, 5));
console.log("Invalid work time:", calculateBreaks(-10, 2));