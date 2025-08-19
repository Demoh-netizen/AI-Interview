# Summary of system/question_generator Django Views, Endpoints, and URLs

This document summarizes the key views, API endpoints, and their functionality in the `system/question_generator` Django app, which manages question sets, user data, and interview project workflows.

---

## Views and Endpoints Summary

### Landing and Project Management

- **landing(request)**  
  Renders the landing page for the question generator app.

- **list_projects(request)**  
  GET endpoint that lists all project folders in the Google Cloud Storage (GCS) bucket.

- **create_project(request)**  
  POST endpoint to create a new project folder in GCS with a specified project type.

- **open_project(request)**  
  POST endpoint to open an existing project folder without password verification.

---

### Question Set Management

- **list_solver_round_categories(request)**  
  GET endpoint to list categories (folders) under `project/question-set/solver-round/` in GCS.

- **list_solver_round_question_sets(request, category)**  
  GET endpoint to list question set JSON files inside a solver-round category folder in GCS.

- **list_question_categories(request)**  
  GET endpoint to list categories (folders) under `project/question-set/` in GCS.

- **list_question_sets(request, category)**  
  GET endpoint to list question set JSON files inside a category folder in GCS.

- **proxy_question_set_file(request, category, filename)**  
  GET endpoint to proxy a question set JSON file from GCS for frontend consumption.

- **generate(request)**  
  GET/POST view to generate new interview question sets using Groq API and save as JSON files in GCS. Supports multiple question types including generic, solver round, and software engineering.

- **question_set_list(request)**  
  View to list all question sets from JSON files in GCS, grouped by prompt/category.

- **question_set_detail(request, prompt, set_name)**  
  View to display details of a specific question set JSON file.

- **approve_question_set(request, prompt, set_name)**  
  POST endpoint to approve a question set for use by updating JSON files in GCS and un-approving others in the same category.

- **delete_question_set(request, prompt, set_name)**  
  POST endpoint to delete a question set JSON file from GCS.

- **edit_question_set(request, prompt, set_name)**  
  GET/POST view to edit a question set JSON file in GCS.

- **compare_question_sets(request, prompt)**  
  View to compare multiple question sets generated from the same prompt.

---

### User Management and CSV Upload

- **upload_csv(request)**  
  POST endpoint to upload a CSV file containing user data.  
  - Saves user data as JSON files in GCS with auto-assigned question sets.  
  - Generates and updates a summary CSV with user info, status, and interview links.

- **get_uploaded_users(request)**  
  GET endpoint to return JSON data of uploaded users for table display, including evaluation flags.

---

### Interview Status Management

- **start_interview(request)**  
  POST endpoint to set interview status (e.g., "interview_in_progress") in user JSON data and update summary CSV.

- **complete_interview(request)**  
  POST endpoint to set interview status to "completed" in user JSON data and update summary CSV.

---

### Evaluation Management

- **evaluate_user_folder(request)**  
  GET endpoint to run evaluation for a selected user folder using transcript files stored in GCS.  
  - Runs evaluation scripts and returns evaluation results.

- **evaluate_candidate(request)**  
  POST endpoint to handle evaluation button click for a specific candidate.  
  - Runs transcript transformation and evaluation scripts based on project type.  
  - Saves evaluation results in GCS.

- **get_evaluated_candidates(request)**  
  GET endpoint to list candidates who have been evaluated.

- **evaluation_summary(request, candidate_name)**  
  View to display evaluation summary for a candidate using existing templates and evaluation JSON data.

---

### Miscellaneous

- **download_summary_csv(request)**  
  GET endpoint to serve the summary CSV file for download.

- **send_mail_to_all(request)**  
  POST endpoint to send emails to all users from the summary CSV with their username, password, and interview links.

---

## Notes

- Most file storage and retrieval operations interact with Google Cloud Storage via Django's `default_storage`.
- JSON files are used extensively to store user data, question sets, and evaluation results.
- The app supports multiple question types and dynamic question set generation.
- Evaluation scripts are run as subprocesses with temporary files for transcript processing.
- Email sending uses Django's email utilities with credentials stored in Django settings.

---

This summary provides a high-level overview of the views and endpoints in the `question_generator` app to assist in understanding the system's backend interview management functionality.
