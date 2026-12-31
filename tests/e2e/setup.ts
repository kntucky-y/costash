import { createDatabase } from "../database";

export default () => Promise.all([createDatabase("test_desktop"), createDatabase("test_phone")]);
