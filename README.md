\# 🏏 Krikbuzz Live – Real-Time Cricket Match Centre



\## Overview



Krikbuzz Live is a full-stack cricket application designed to provide real-time match scores, ball-by-ball commentary, scorecards, fan predictions and interactive live chat.



\## Features



\- Real-time cricket score updates using WebSockets

\- Live, upcoming and completed matches

\- Detailed match scorecards

\- Ball-by-ball commentary

\- Partnership statistics

\- Playing XI information

\- Live fan chat

\- Fan predictions

\- User authentication

\- Role-based access control

\- Admin match management

\- Responsive dark-themed interface



\## Technology Stack



| Layer | Technology |

|---|---|

| Frontend | React.js, Vite |

| Styling | Tailwind CSS |

| Backend | Python, FastAPI |

| Real-time Communication | WebSockets |

| API Communication | Axios, REST API |

| Version Control | Git and GitHub |



\## System Architecture



React Frontend → FastAPI Backend → Database



WebSockets enable real-time communication between the backend and connected clients.



\## Installation and Setup



\### Backend Setup



```bash

cd backend

python -m venv venv

```



Activate the virtual environment on Windows:



```powershell

.\\venv\\Scripts\\Activate.ps1

```



Install dependencies:



```bash

pip install -r requirements.txt

```



Start the backend:



```bash

uvicorn main:app --reload

```



Backend URL: http://127.0.0.1:8000



API Documentation: http://127.0.0.1:8000/docs



\### Frontend Setup



Open another terminal:



```bash

cd frontend

npm install

npm run dev

```



Frontend URL: http://localhost:5173



\## User Roles



\### Fan



\- View live matches

\- Access scorecards and commentary

\- Participate in live chat

\- Submit match predictions



\### Admin



\- Manage matches

\- Manage player information

\- Update match scores



\## Future Enhancements



\- Integration with external cricket data providers

\- Push notifications

\- Advanced match analytics

\- Improved scalability

\- Mobile application

\- Cloud deployment



\## Conclusion



Krikbuzz Live demonstrates full-stack development, real-time communication, REST API integration and interactive cricket match experiences using modern web technologies.


---

## Developer & Contact

**Developer:** Sagar R

- **Email:** [sagar181721@gmail.com](mailto:sagar181721@gmail.com)
- **Contact:** +91 6362881306
- **GitHub:** [SagarR012](https://github.com/SagarR012)
- **LinkedIn:** [Sagar R](https://www.linkedin.com/in/sagar-r-09923b326)
- **Project:** [Krikbuzz Live](https://github.com/SagarR012/krikbuzz-live)

---

**Developed with passion for Cricket and Technology.**
